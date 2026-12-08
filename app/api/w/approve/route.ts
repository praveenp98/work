import { asPerson, personApproval } from "@/lib/amazon/approve";
import { permit, whoIsActing } from "@/lib/roles";
import { displayName } from "@/lib/team";
import { NextResponse } from "next/server";
import { isAdProposal, UPGRADE_ERROR } from "@/lib/plan-gate";
import { can } from "@/lib/tier";
import { hasAccess, isAudit } from "@/lib/access";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { applyMany, type ApplyOutcome } from "@/lib/apply";
import { datadoeOn } from "@/lib/datadoe";
import { howTo } from "@/lib/howto";
import type { Proposal } from "@/lib/rules/types";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { hostOf, planOf, trackServer } from "@/lib/track-server";
import { approvedBy } from "@/lib/team";
import { basisKey } from "@/lib/manager";
import { applyChanges, clearPending, FREE_PROPOSALS, latestRuns, loadWorkspace, queuePending } from "@/lib/workspace";

/**
 * Approve fixes from the dashboard.
 *  - Amazon connected directly (DataDoe): Rocco makes each change in Amazon (dry run first), logs it, and checks the
 *    result on a later day. Changes Rocco can't make yet come back with exact steps.
 *  - Otherwise (Claude / report inbox teams): queued like texting "YES N1".
 * The top fix of each check is free; the rest need a plan.
 */
export const maxDuration = 300;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; brand?: string; codes?: unknown; keys?: Record<string, string>; cancel?: boolean; kind?: string; mode?: string };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  const codes = Array.isArray(b.codes) ? b.codes.map(String).map((c) => c.toUpperCase()).filter((c) => /^[A-Z]\d{1,3}$/.test(c)).slice(0, 300) : [];
  if (!store || !ws || !codes.length) return NextResponse.json({ ok: false }, { status: 400 });
  // Free audit: read-only, nothing is made or logged as made (hard rule 6).
  if (isAudit(ws)) return NextResponse.json({ ok: false, audit: true, error: AUDIT_READ_ONLY }, { status: 402 });
  const brand = b.brand || Object.keys(ws.brands)[0] || "main";
  // Roles (lib/roles.ts): a proposer's tap puts the changes forward for an approver; a viewer can't do either.
  const acting = await whoIsActing(ws);
  if (!b.cancel && acting.role === "proposer") {
    const runs0 = await latestRuns(store, ws, brand);
    const known = new Map(runs0.flatMap((r) => r.proposals.map((p) => [p.code, r.id] as const)));
    const at = new Date().toISOString(), by = displayName(ws, acting.email!);
    const keep = (ws.proposed ?? []).filter((x) => !(x.brand === brand && codes.includes(x.code)));
    const add = codes.filter((c) => known.has(c)).map((code) => ({ code, brand, runId: known.get(code)!, by, at }));
    ws.proposed = [...keep, ...add].slice(-500);
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true, proposed: add.map((x) => x.code), note: "Put forward: an approver makes these changes." });
  }
  if (!b.cancel) { const no = await permit(ws, "approve"); if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 }); } // viewers can't approve
  if (b.cancel) {
    await clearPending(store, ws, "apply", codes);
    return NextResponse.json({ ok: true, cancelled: codes });
  }
  const runs = await latestRuns(store, ws, brand);
  const allowed = new Map<string, boolean>();
  const props = new Map<string, { p: Proposal; runId: string }>();
  for (const r of runs) r.proposals.forEach((p, i) => { allowed.set(p.code, hasAccess(ws) || i < FREE_PROPOSALS); props.set(p.code, { p, runId: r.id }); });
  // Rocco Reseller: ad proposals are part of Hire Rocco. They're not shown to reseller teams; refuse them here too.
  if (!can(ws, "ads")) {
    const ads = codes.filter((c) => { const x = props.get(c); return !!x && isAdProposal(x.p); });
    if (ads.length) return NextResponse.json({ ok: false, error: UPGRADE_ERROR, upgrade: true, refused: ads }, { status: 402 });
  }
  // Codes restart every run. If the page was drawn from an older run, a code can mean another keyword now: refuse.
  const keys = b.keys && typeof b.keys === "object" ? b.keys : null;
  if (keys && codes.some((c) => { const x = props.get(c); return typeof keys[c] === "string" && (!x || basisKey(x.p) !== keys[c]); })) {
    return NextResponse.json({ ok: false, stale: true, error: "Today's jobs just refreshed with new numbers. Reload the page and approve again: nothing was changed." }, { status: 409 });
  }
  const locked = codes.filter((c) => allowed.get(c) === false);
  const ok = codes.filter((c) => allowed.get(c));

  const account = ws.amazon?.accounts?.find((a) => a.name === brand) ?? ws.amazon?.accounts?.[0];
  // One job_approved per approved job (server-side since Dec 3, so it counts approvals that reached Rocco).
  const approved = () => { if (ok.length) trackServer(ws.id, "job_approved", { kind: clean(b.kind) ?? kindOf(props.get(ok[0])?.p), mode: clean(b.mode), changes: ok.length, host: hostOf(req), plan: planOf(ws) }); };
  if (datadoeOn() && account && ok.length) {
    // Changes in a real Amazon account: paying teams only, under a daily safety cap.
    if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to make changes in Amazon." }, { status: 402 });
    approved();
    const done = new Set((await store.listActions(ws.id, { brand })).map((a) => `${a.runId}:${a.code}`));
    const out: (ApplyOutcome & { how?: string })[] = [];
    const todo = ok.filter((c) => { const { runId } = props.get(c)!; if (done.has(`${runId}:${c}`)) { out.push({ code: c, status: "applied" }); return false; } return true; });
    if (todo.length && !(await spend(store, ws, "writes", todo.length))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const by = await approvedBy(ws);
    // One job = one batch per change type (lib/apply.ts).
    const results = await asPerson(store, ws, () => applyMany(account.id, todo.map((c) => props.get(c)!.p), `rocco:${ws.id}:${todo.map((c) => `${props.get(c)!.runId.slice(0, 8)}${c}`).join(",")}`));
    // Log every applied change in one write per note (one write each took 50 bids past the time limit on Dec 6).
    const byNote = new Map<string, { codes: string[]; patch: Record<string, Partial<Proposal>> }>();
    for (const r of results) {
      const { p } = props.get(r.code)!;
      out.push(r.status === "applied" ? r : { ...r, how: howTo(p) });
      if (r.status !== "applied") continue;
      const note = `made by Rocco in Amazon${r.actionId ? ` (action ${r.actionId})` : ""}${r.paused ? `: paused ${r.paused} ad${r.paused === 1 ? "" : "s"}` : ""}${by}`;
      const g = byNote.get(note) ?? { codes: [], patch: {} };
      g.codes.push(r.code);
      if (p.ids?.adIds || p.ids?.budgetRuleId || p.ids?.targetId) g.patch[r.code] = { ids: p.ids };
      byNote.set(note, g);
    }
    const who = (await personApproval(ws)) as { who: string };
    // Who put each change forward: a proposer on the team, else Rocco. Their proposals are cleared once made.
    const proposer = new Map((ws.proposed ?? []).filter((x) => x.brand === brand).map((x) => [x.code, x.by]));
    for (const [note, g] of byNote) {
      const groups = new Map<string, string[]>();
      for (const c of g.codes) { const k = proposer.get(c) ?? "Rocco"; groups.set(k, [...(groups.get(k) ?? []), c]); }
      for (const [proposedBy, cs] of groups) await applyChanges(store, ws, cs, { brand, note, patch: Object.keys(g.patch).length ? g.patch : undefined, meta: { accountId: account.id, proposedBy, approvedBy: who.who } });
    }
    if (proposer.size) { const f = await store.getWorkspaceById(ws.id); if (f?.proposed) { const made = new Set(results.filter((r) => r.status === "applied").map((r) => r.code)); f.proposed = f.proposed.filter((x) => !(x.brand === brand && made.has(x.code))); await store.saveWorkspace(f); } }
    trackServer(ws.id, "changes_made", { made: out.filter((x) => x.status === "applied").length, failed: out.filter((x) => x.status === "failed").length });
    return NextResponse.json({ ok: true, direct: true, results: out, locked });
  }

  approved();
  const already = new Set((ws.pending ?? []).filter((p) => p.type === "apply").flatMap((p) => p.codes));
  const queue = ok.filter((c) => !already.has(c));
  if (queue.length) await queuePending(store, ws, { type: "apply", codes: queue, brand, at: new Date().toISOString(), by: "dashboard" });
  return NextResponse.json({ ok: true, approved: queue, locked });
}

const clean = (v: unknown) => (typeof v === "string" && /^[a-z_-]{1,30}$/.test(v) ? v : undefined);
const kindOf = (p?: Proposal) => (p ? clean(String(p.kind)) : undefined);
