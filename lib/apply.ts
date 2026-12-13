import { pauseSkuAds } from "./stock-ads";
import { applyBudgetRule } from "./budget-rules";
import { placementKey, placementList } from "./rules/placement";
import { runAction, waitForAction, type ActionResult } from "./datadoe";
import { targetBody } from "./create-campaign";
import type { Proposal } from "./rules/types";
import { capCheck } from "./amazon/caps";
import { swapChildAd } from "./pro-apply";

/**
 * Approve → Rocco makes the change in Amazon (DataDoe write Actions, formats checked with DataDoe dry runs Nov 22):
 *  - negative exact keyword    AMAZON_ADS_TARGETS_ADD     (negative: true); negative product (ASIN) the same way
 *  - keyword/target bid        AMAZON_ADS_TARGETS_UPDATE
 *  - campaign daily budget     AMAZON_ADS_CAMPAIGNS_UPDATE (budgets: MONETARY / DAILY), also budget-capped pacing
 *  - placement adjustment      AMAZON_ADS_CAMPAIGNS_UPDATE (placementBidAdjustments: the full list, one changed)
 *  - day-of-week schedule      AMAZON_ADS_SP_BUDGET_RULES_ADD → _ASSOCIATE (lib/budget-rules.ts)
 * A job's changes go out as one Action per type (≤100 items: 3 DataDoe tokens instead of 3 per change). Each batch is
 * dry-run first (free); if DataDoe rejects the batch, each change is tried on its own so one bad item doesn't block
 * the rest. New campaigns from winners: lib/create-campaign.ts.
 * Hard rules: only after the seller's explicit approval, logged as an action, reversible (undo text on the proposal).
 */
export interface ActionPlan { type: string; details: Record<string, unknown[]> }

/** Sponsored Brands keyword bids (pro tactic V) go out as SPONSORED_BRANDS; everything else is Sponsored Products. */
export const adProductOf = (p: Pick<Proposal, "ad">) => (p.ad === "sb" ? "SPONSORED_BRANDS" : "SPONSORED_PRODUCTS");

const item = (p: Proposal): { type: string; field: string; value: Record<string, unknown> } | null => {
  const ids = p.ids ?? {};
  if (p.kind === "negative" && ids.campaignId && ids.adGroupId) {
    // Negative exact keyword, or negative product (an ASIN that gets clicks and no orders; format checked Dec 6).
    const asin = p.matchType === "negative product" ? p.target : undefined;
    return { type: "AMAZON_ADS_TARGETS_ADD", field: "targets", value: targetBody(asin ? { asin } : { keyword: p.target, match: "EXACT" }, { campaignId: ids.campaignId, adGroupId: ids.adGroupId }, { negative: true }) };
  }
  if (p.kind === "bid" && ids.keywordId && typeof p.proposed === "number" && p.proposed > 0) {
    return { type: "AMAZON_ADS_TARGETS_UPDATE", field: "targets", value: { targetId: ids.keywordId, adProduct: adProductOf(p), bid: Math.round(p.proposed * 100) / 100 } };
  }
  if (p.kind === "placement" && ids.campaignId && p.placementAdj && typeof p.proposed === "number" && typeof p.current === "number") {
    const k = placementKey(p.target);
    if (k) return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", field: "campaigns", value: { campaignId: ids.campaignId, placementBidAdjustments: placementList(p.placementAdj, { key: k, to: p.proposed }) } };
  }
  if ((p.kind === "budget" || p.kind === "pacing") && ids.campaignId && typeof p.proposed === "number" && p.proposed >= 1) {
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", field: "campaigns", value: { campaignId: ids.campaignId, budgets: [{ budgetType: "MONETARY", recurrenceTimePeriod: "DAILY", budgetValue: { monetaryBudgetValue: { monetaryBudget: { value: Math.round(p.proposed * 100) / 100 } } } }] } };
  }
  return null;
};

/** Every value of one key in a nested result, in order (e.g. the targetIds of a TARGETS_ADD batch). */
export function allIds(x: unknown, key: string, out: string[] = []): string[] {
  if (Array.isArray(x)) { for (const v of x) allIds(v, key, out); return out; }
  if (!x || typeof x !== "object") return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (k === key && (typeof v === "string" || typeof v === "number")) out.push(String(v));
    else allIds(v, key, out);
  }
  return out;
}

export function planFor(p: Proposal): ActionPlan | null {
  const i = item(p);
  return i ? { type: i.type, details: { [i.field]: [i.value] } } : null;
}

export type ApplyOutcome =
  | { code: string; status: "applied"; actionId?: string; paused?: number }
  | { code: string; status: "manual"; reason: string }
  | { code: string; status: "failed"; reason: string };

const err = (e: unknown) => ({ ok: false, error: String(e instanceof Error ? e.message : e) }) as ActionResult;
const readOnly = (e?: string) => /403|READ_ONLY|read only|access level/i.test(e ?? "");
const disabled = (e?: string) => /disabled|not enabled|enable it/i.test(e ?? "");
const manualReason = (p: Proposal) => (p.kind === "harvest" || p.kind === "defense" || p.kind === "rank" ? "New campaigns are created from the job card." : p.ids?.campaignId || p.ids?.keywordId ? "This kind of change is made by hand for now." : "Amazon IDs for this change aren't in the data yet.");

function liveFailure(code: string, e?: string): ApplyOutcome {
  if (readOnly(e)) return { code, status: "manual", reason: "Rocco has read-only access to this account. Reconnect with edit access to let me make changes." };
  if (disabled(e)) return { code, status: "manual", reason: "This change type is switched off in DataDoe (Settings → Actions)." };
  console.warn(`[apply] ${code} refused: ${e}`);
  if (/429|rate/i.test(e ?? "")) return { code, status: "failed", reason: "Amazon is busy right now, so nothing changed. Try again in a minute." };
  if (/40[04]|not found|archived/i.test(e ?? "")) return { code, status: "failed", reason: "Amazon couldn't find that keyword or campaign anymore (it may have been changed or archived), so nothing changed." };
  return { code, status: "failed", reason: "Amazon said no to this change, so nothing changed. You can make it by hand below, or try again tomorrow." };
}

/**
 * Per-item results of one batch Action, like Amazon's bulk-operations sheet: which rows went live and which didn't.
 * DataDoe reports them as success/error arrays with an index, or only as a message ("Item 9: [DUPLICATE_FIELD_VALUE_
 * FOUND] Duplicate entry found Item 10: ...", 1-based) with counts. Rows not named as errors count as live.
 */
export function itemOutcomes(fin: { status: string; result?: unknown } | null, n: number): { ok: boolean; error?: string; id?: string }[] {
  const out = Array.from({ length: n }, () => ({ ok: true }) as { ok: boolean; error?: string; id?: string });
  if (!fin) return out.map(() => ({ ok: false, error: "Amazon didn't confirm this one in time. Check it in the change log tomorrow." }));
  const r = (fin.result ?? {}) as { success?: { index?: number; targetId?: string }[]; error?: { index?: number; message?: string; errorType?: string }[]; message?: string; errorCount?: number };
  if (Array.isArray(r.success)) for (const x of r.success) if (typeof x?.index === "number" && out[x.index]) out[x.index].id = findIdIn(x);
  if (Array.isArray(r.error)) for (const x of r.error) if (typeof x?.index === "number" && out[x.index]) out[x.index] = { ok: false, error: friendlyItemError(String(x.message ?? x.errorType ?? "")) };
  const named = [...String(r.message ?? "").matchAll(/Item (\d+):\s*(.*?)(?=\s*Item \d+:|$)/g)];
  for (const [, i, msg] of named) { const k = Number(i) - 1; if (out[k]) out[k] = { ok: false, error: friendlyItemError(msg) }; }
  if (/FAIL|ERROR|REJECT|CANCEL/i.test(fin.status) && !named.length && !Array.isArray(r.error)) return out.map(() => ({ ok: false, error: friendlyItemError(String(r.message ?? fin.status)) }));
  return out;
}
const findIdIn = (x: unknown): string | undefined => allIds(x, "targetId")[0];

/** Amazon's per-row error in plain words, with Amazon's own code kept for support. */
export function friendlyItemError(msg: string): string {
  const code = msg.match(/\[([A-Z_]+)\]/)?.[1] ?? "";
  if (/DUPLICATE/.test(code)) return "Already in Amazon (a duplicate in this batch or already set), so nothing new was added.";
  if (/INVALID_CHARACTERS/.test(code)) return "Amazon rejected a character in the name. Nothing changed.";
  if (/NOT_FOUND|ARCHIVED/.test(code)) return "Amazon couldn't find that keyword or campaign anymore. Nothing changed.";
  return `Amazon said no${code ? ` (${code})` : ""}: ${msg.replace(/\[[A-Z_]+\]\s*/, "").replace(/For Country : \w+, Error : /, "").slice(0, 160)}`;
}

/** One change: dry run, then live. */
export async function applyInAmazon(accountId: string, p: Proposal, key: string): Promise<ApplyOutcome> {
  return (await applyMany(accountId, [p], key))[0];
}

/** Several changes (one job): grouped into one Action per type, dry run first, isolated retries on rejection. */
export async function applyMany(accountId: string, ps: Proposal[], key: string): Promise<ApplyOutcome[]> {
  const out = new Map<string, ApplyOutcome>();
  const groups = new Map<string, { field: string; items: { p: Proposal; value: Record<string, unknown> }[] }>();
  for (const p of ps) {
    // Hard caps (lib/amazon/caps.ts): enforced here whatever the UI, a rule or the planner asked for.
    const over = capCheck(p);
    if (over) { out.set(p.code, { code: p.code, status: "failed", reason: over }); continue; }
    if (p.kind === "ads_down" && (p.current ?? 1) > 0) { out.set(p.code, { code: p.code, status: "manual", reason: "It still has stock, so I don't pause its ads: lower its bids by hand until the shipment lands." }); continue; }
    if (p.kind === "ads_down") {
      // Pause this SKU's own product ads (lib/stock-ads.ts); the ad IDs ride on the proposal for undo.
      const r = await pauseSkuAds(accountId, p.target, `${key}:${p.code}`).catch((e) => ({ ok: false as const, error: String(e) }));
      if (r.ok) { p.ids = { ...(p.ids ?? {}), adIds: r.adIds }; out.set(p.code, { code: p.code, status: "applied", paused: r.adIds.length }); }
      else out.set(p.code, "none" in r && r.none ? { code: p.code, status: "manual", reason: r.error } : liveFailure(p.code, r.error));
      continue;
    }
    if (p.kind === "child") {
      // Best variation (pro tactic 6): add the sibling's product ad, then pause the weak one; both IDs kept for undo.
      const r = await swapChildAd(accountId, p, `${key}:${p.code}`).catch((e) => ({ ok: false as const, error: String(e) }));
      if (r.ok) { p.swap = { ...p.swap!, ...(r.newAdId ? { newAdId: r.newAdId } : {}) }; out.set(p.code, { code: p.code, status: "applied" }); }
      else out.set(p.code, !p.swap || !p.ids?.adGroupId || !p.ids?.adIds?.length ? { code: p.code, status: "manual", reason: manualReason(p) } : liveFailure(p.code, r.error));
      continue;
    }
    if (p.kind === "daypart") {
      // Create the schedule rule, then attach it (two steps, each dry-run first); its ID rides on the proposal for undo.
      const r = await applyBudgetRule(accountId, p, `${key}:${p.code}`).catch((e) => ({ ok: false as const, error: String(e) }));
      if (r.ok) { p.ids = { ...(p.ids ?? {}), budgetRuleId: r.ruleId }; out.set(p.code, { code: p.code, status: "applied" }); }
      else out.set(p.code, "disabled" in r && r.disabled ? { code: p.code, status: "manual", reason: "Budget rules are switched off in DataDoe (Settings → Actions)." } : !p.rule || !p.ids?.campaignId ? { code: p.code, status: "manual", reason: manualReason(p) } : liveFailure(p.code, r.error));
      continue;
    }
    const i = item(p);
    if (!i) { out.set(p.code, { code: p.code, status: "manual", reason: manualReason(p) }); continue; }
    const g = groups.get(i.type) ?? { field: i.field, items: [] };
    g.items.push({ p, value: i.value });
    groups.set(i.type, g);
  }
  for (const [type, g] of groups) {
    // Never send the same change twice in one batch (Dec 8: "fitness journal" ×3 → 1 live, 2 rejected as duplicates).
    const seen = new Map<string, string>();
    g.items = g.items.filter((x) => {
      const id = JSON.stringify(x.value), first = seen.get(id);
      if (first) { out.set(x.p.code, { code: x.p.code, status: "failed", reason: `Same change as ${first}, so it was sent once.` }); return false; }
      seen.set(id, x.p.code); return true;
    });
    for (let k = 0; k < g.items.length; k += 100) {
      const chunk = g.items.slice(k, k + 100);
      const details = { [g.field]: chunk.map((x) => x.value) };
      const dry = await runAction(accountId, type, details, { dryRun: true }).catch(err);
      // Refused by Rocco's own gateway (stop, pause, no approval, daily cap): say exactly why; nothing reached Amazon.
      if (dry.refused) { for (const x of chunk) out.set(x.p.code, { code: x.p.code, status: "failed", reason: dry.error ?? "Refused." }); continue; }
      if (!dry.ok) {
        if (chunk.length === 1) {
          console.warn(`[apply] ${chunk[0].p.code} dry run refused: ${dry.error}`);
          out.set(chunk[0].p.code, disabled(dry.error)
            ? { code: chunk[0].p.code, status: "manual", reason: "This change type is switched off in DataDoe (Settings → Actions)." }
            : { code: chunk[0].p.code, status: "failed", reason: "I checked it with Amazon first and it wouldn't be accepted, so nothing changed. Here's how to make it by hand." });
          continue;
        }
        for (const x of chunk) out.set(x.p.code, (await applyMany(accountId, [x.p], `${key}:${x.p.code}`))[0]); // isolate the bad one
        continue;
      }
      const previous = chunk.map((x) => ({ code: x.p.code, target: x.p.target, from: x.p.current ?? null, to: x.p.proposed ?? null }));
      const live = await runAction(accountId, type, details, { idempotencyKey: `${key}:${type}:${k}`, previous, code: chunk.map((x) => x.p.code).join(",") }).catch(err);
      for (const x of chunk) out.set(x.p.code, live.ok ? { code: x.p.code, status: "applied", actionId: live.id } : live.refused ? { code: x.p.code, status: "failed", reason: live.error ?? "Refused." } : liveFailure(x.p.code, live.error));
      // Wait for Amazon's per-row answer (bulk-sheet style): rows it rejected are failed with its reason, not "done".
      // New negatives keep the ID Amazon gave them when it sends one, so the change can be undone.
      if (live.ok && live.id && !process.env.VITEST) {
        const fin = await waitForAction(live.id, 12).catch(() => null);
        itemOutcomes(fin, chunk.length).forEach((r, n) => {
          const x = chunk[n];
          if (!r.ok) out.set(x.p.code, { code: x.p.code, status: "failed", reason: r.error ?? "Amazon said no." });
          else if (r.id && type === "AMAZON_ADS_TARGETS_ADD") x.p.ids = { ...(x.p.ids ?? {}), targetId: r.id };
        });
      }
    }
  }
  return ps.map((p) => out.get(p.code)!);
}
