import { hasAccess } from "./access";
import { can } from "./tier";
import { applyMany } from "./apply";
import { withAmazon } from "./amazon/guard";
import { datadoeOn } from "./datadoe";
import { applyTuning, accountMemory, forAccount, tuning } from "./memory";
import { pickRule, rulesOf, type AutoRule } from "./controls";
import { respectStrategy } from "./strategy";
import type { Proposal } from "./rules/types";
import { spend } from "./security";
import type { Store, Workspace } from "./store/types";
import { applyChanges, latestRuns } from "./workspace";

/**
 * The autonomy ladder (the team picks it on the dashboard; default is level 1):
 *  1 "approve"     every change waits for a tap (today's behaviour).
 *  2 "guardrails"  money-saving changes inside the guardrails are made by themselves each morning: negatives, bid
 *                  decreases, budget cuts on losing campaigns. Everything that spends more still waits for a tap.
 *  3 "auto"        every one-tap change is made by itself (also bid raises and budget raises). New campaigns, restock
 *                  plans, placements and structure still wait.
 * Choosing level 2 or 3 is the team's explicit standing approval (Amazon Agent Policy: approved, logged, reversible).
 * Guardrails always apply: ±20% bid cap per step (rules engine), at most MAX changes a day, the daily write limit,
 * the kill switch, skip-learning (things the team skipped twice don't auto-apply), the one-week check + undo.
 */
export type Autonomy = "approve" | "guardrails" | "auto";
export const MAX_AUTO_PER_DAY = 25;

export function autoEligible(p: Proposal, level: Autonomy): boolean {
  if (level === "approve") return false;
  const down = typeof p.proposed === "number" && typeof p.current === "number" && p.proposed < p.current;
  if (p.kind === "negative") return true;
  if (p.kind === "bid" || p.kind === "budget") return level === "auto" || down;
  if (p.kind === "ads_down") return p.current === 0; // out of stock: pausing its own ads only saves money, and undoes in one tap
  return false; // harvest (new campaign), placement, structure: always a tap
}

export interface AutoResult { made: Proposal[]; failed: number }

/**
 * Run once per account after the morning pull (app/api/cron/amazon/batch). Since Dec 7 the team's auto-approve rules
 * (lib/controls.ts) decide what's made without a tap; the old ladder levels read as equivalent rules.
 * Each change is approved by the rule that matched it (named in the change log), inside the rule's own daily cap and
 * the server's hard caps; a paused or stopped account gets nothing.
 */
export async function runAutopilot(store: Store, wsId: string, account: { id: string; name: string }): Promise<AutoResult> {
  const ws = await store.getWorkspaceById(wsId);
  const rules = ws ? rulesOf(ws).filter((r) => r.enabled) : [];
  if (!ws || !rules.length || !hasAccess(ws) || !can(ws, "autopilot_ads") || !datadoeOn() || process.env.ROCCO_WRITES_OFF === "1") return { made: [], failed: 0 };
  if (ws.amazon?.accounts?.find((a) => a.id === account.id)?.pausedAt) return { made: [], failed: 0 };
  const brand = account.name;
  const runs = await latestRuns(store, ws, brand);
  const actions = await store.listActions(ws.id, { brand });
  const done = new Set(actions.map((a) => `${a.runId}:${a.code}`));
  const open = runs.flatMap((r) => r.proposals.map((p) => ({ p, runId: r.id }))).filter((x) => !done.has(`${x.runId}:${x.p.code}`));
  // Respect what the team taught Rocco: skipped kinds/targets don't get made automatically.
  const allowed = new Set(respectStrategy(ws.brands[brand], open.map((x) => x.p)).kept.map((p) => p.code)); // per-client strategy
  const { shown } = applyTuning(open.map((x) => x.p).filter((p) => allowed.has(p.code)), tuning(accountMemory(actions, forAccount(ws.skips, brand, ws.amazon?.accounts?.length ?? 1)), forAccount(ws.skips, brand, ws.amazon?.accounts?.length ?? 1)));
  const ok = new Set(shown.map((p) => p.code));
  const dayAgo = Date.now() - 86_400_000;
  const used: Record<string, number> = {};
  for (const a of actions) if (a.ruleId && new Date(a.appliedAt).getTime() > dayAgo) used[a.ruleId] = (used[a.ruleId] ?? 0) + 1;
  const byRule = new Map<string, { rule: AutoRule; items: { p: Proposal; runId: string }[] }>();
  let n = 0;
  for (const x of open.filter((x) => ok.has(x.p.code)).sort((a, b) => b.p.valueMonthly - a.p.valueMonthly)) {
    if (n >= MAX_AUTO_PER_DAY) break;
    const rule = pickRule(rules, x.p, account.id, used);
    if (!rule) continue;
    used[rule.id] = (used[rule.id] ?? 0) + 1;
    n++;
    const g = byRule.get(rule.id) ?? { rule, items: [] };
    g.items.push(x);
    byRule.set(rule.id, g);
  }
  if (!n) return { made: [], failed: 0 };
  if (!(await spend(store, ws, "writes", n))) return { made: [], failed: 0 };
  const day = new Date().toISOString().slice(0, 10);
  const made: Proposal[] = [];
  let failed = 0;
  for (const { rule, items } of byRule.values()) {
    const results = await withAmazon(store, ws, { by: "rule", ruleId: rule.id, rule: rule.name }, () => applyMany(account.id, items.map((x) => x.p), `rocco:${ws.id}:auto:${day}:${rule.id.slice(0, 8)}`), "Rocco");
    for (const r of results) {
      const x = items.find((t) => t.p.code === r.code)!;
      if (r.status === "applied") {
        await applyChanges(store, ws, [r.code], { brand, runId: x.runId, note: `made by Rocco automatically: auto-approved by rule "${rule.name}"${r.actionId ? ` (action ${r.actionId})` : ""}${r.paused ? `: paused ${r.paused} ads (out of stock)` : ""}`, patch: x.p.ids?.adIds || x.p.ids?.targetId ? { [r.code]: { ids: x.p.ids } } : undefined, meta: { accountId: account.id, proposedBy: "Rocco", approvedBy: `rule "${rule.name}"`, ruleId: rule.id } }).catch(() => null);
        made.push(x.p);
      } else if (r.status === "failed") failed++;
    }
  }
  return { made, failed };
}

/** The line added to the morning message. */
export function autopilotLine(r: AutoResult, ws: Pick<Workspace, "autonomy">): string | null {
  if (!r.made.length) return null;
  const save = Math.round(r.made.reduce((t, p) => t + p.valueMonthly, 0));
  return `🤖 Made ${r.made.length} change${r.made.length === 1 ? "" : "s"} on my own (under your auto-approve rules)${save ? `, ~$${save.toLocaleString("en-US")}/mo` : ""}. Each is in the change log, checked in a week, one tap to undo.`;
}
