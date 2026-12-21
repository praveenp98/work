import { jobsIncluded } from "./plan-gate";
import { withAmazon, type Approval } from "./amazon/guard";
import { applyMany, type ApplyOutcome } from "./apply";
import { howTo } from "./howto";
import type { Proposal } from "./rules/types";
import { LIMIT_MSG, spend } from "./security";
import type { ConnectedAccount, Store, Workspace } from "./store/types";
import { trackServer } from "./track-server";
import { applyChanges } from "./workspace";

export type MadeOutcome = ApplyOutcome & { how?: string };

/**
 * Make approved jobs in Amazon (DataDoe) and log them. One path for every place a person approves: the dashboard
 * (app/api/w/approve) and Claude through the Rocco connector (lib/mcp/amazonTools.ts). The caller has already checked
 * access, role, plan and stale codes; this spends the daily write cap, runs the writes under the person's approval
 * (lib/amazon/guard.ts: the gateway refuses a write without one), and logs each change with who approved it.
 */
export async function makeApproved(store: Store, ws: Workspace, o: {
  brand: string;
  account: Pick<ConnectedAccount, "id">;
  codes: string[];
  props: Map<string, { p: Proposal; runId: string }>;
  approval: Extract<Approval, { by: "person" }>;
  /** Appended to each change-log note, e.g. " · approved by Sam". */
  byLine: string;
}): Promise<{ ok: true; results: MadeOutcome[] } | { ok: false; error: string; status: number }> {
  const { brand, account, props } = o;
  // Rocco Listings / Rocco Logs come without daily jobs (lib/plan-gate.ts): the connector path refuses them too.
  if (!jobsIncluded(ws)) return { ok: false, error: "Today's jobs are part of Hire Rocco. Upgrade to use them.", status: 402 };
  const done = new Set((await store.listActions(ws.id, { brand })).map((a) => `${a.runId}:${a.code}`));
  const out: MadeOutcome[] = [];
  const todo = o.codes.filter((c) => { const { runId } = props.get(c)!; if (done.has(`${runId}:${c}`)) { out.push({ code: c, status: "applied" }); return false; } return true; });
  if (todo.length && !(await spend(store, ws, "writes", todo.length))) return { ok: false, error: LIMIT_MSG.writes, status: 429 };
  if (!todo.length) return { ok: true, results: out };
  // One job = one batch per change type (lib/apply.ts).
  const results = await withAmazon(store, ws, o.approval, () => applyMany(account.id, todo.map((c) => props.get(c)!.p), `rocco:${ws.id}:${todo.map((c) => `${props.get(c)!.runId.slice(0, 8)}${c}`).join(",")}`));
  // Log every applied change in one write per note (one write each took 50 bids past the time limit on Dec 6).
  const byNote = new Map<string, { codes: string[]; patch: Record<string, Partial<Proposal>> }>();
  for (const r of results) {
    const { p } = props.get(r.code)!;
    out.push(r.status === "applied" ? r : { ...r, how: howTo(p) });
    if (r.status !== "applied") continue;
    const note = `made by Rocco in Amazon${r.actionId ? ` (action ${r.actionId})` : ""}${r.paused ? `: paused ${r.paused} ad${r.paused === 1 ? "" : "s"}` : ""}${o.byLine}`;
    const g = byNote.get(note) ?? { codes: [], patch: {} };
    g.codes.push(r.code);
    if (p.ids?.adIds || p.ids?.budgetRuleId || p.ids?.targetId) g.patch[r.code] = { ids: p.ids };
    byNote.set(note, g);
  }
  // Who put each change forward: a proposer on the team, else Rocco. Their proposals are cleared once made.
  const proposer = new Map((ws.proposed ?? []).filter((x) => x.brand === brand).map((x) => [x.code, x.by]));
  for (const [note, g] of byNote) {
    const groups = new Map<string, string[]>();
    for (const c of g.codes) { const k = proposer.get(c) ?? "Rocco"; groups.set(k, [...(groups.get(k) ?? []), c]); }
    for (const [proposedBy, cs] of groups) await applyChanges(store, ws, cs, { brand, note, patch: Object.keys(g.patch).length ? g.patch : undefined, meta: { accountId: account.id, proposedBy, approvedBy: o.approval.who } });
  }
  if (proposer.size) { const f = await store.getWorkspaceById(ws.id); if (f?.proposed) { const made = new Set(results.filter((r) => r.status === "applied").map((r) => r.code)); f.proposed = f.proposed.filter((x) => !(x.brand === brand && made.has(x.code))); await store.saveWorkspace(f); } }
  trackServer(ws.id, "changes_made", { made: out.filter((x) => x.status === "applied").length, failed: out.filter((x) => x.status === "failed").length });
  return { ok: true, results: out };
}
