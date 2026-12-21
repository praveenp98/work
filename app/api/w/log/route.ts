import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { checkPlan, newPlan } from "@/lib/action-agent";
import { loadLog } from "@/lib/change-log";
import { datadoeOn } from "@/lib/datadoe";
import { allow } from "@/lib/human";
import { putBackPlan } from "@/lib/log-putback";
import { refusal } from "@/lib/plan-gate";
import { permit } from "@/lib/roles";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Rocco Logs, "Put it back" for a change another tool made: { t, op: "putback", id }; { t, op: "note", id: planId, note } adds the
 * optional note to that plan before it runs.
 * Builds the reverse Action, runs Amazon's free check on it (dry run, never reaches Amazon) and saves it as a normal
 * Actions plan. Nothing changes here: the person then approves it through POST /api/w/actions { op: "run" }, which
 * checks it again, makes it through the gateway and logs it, exactly like any other approved change.
 */
type Body = { t?: string; op?: string; id?: string; note?: string };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if ((b.op !== "putback" && b.op !== "note") || typeof b.id !== "string" || b.id.length > 80) return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to put changes back in Amazon. The log itself stays free." }, { status: 402 });
  { const no = refusal(ws, "actions_studio"); if (no) return NextResponse.json(no.body, { status: no.status }); }
  { const no = await permit(ws, "approve"); if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 }); }
  if (!datadoeOn()) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  if (!allow(`logputback:${ws.id}`, 20, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });
  const clean = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 300);

  if (b.op === "note") {
    const p = ws.amazon?.actionPlans?.find((x) => x.id === b.id && x.status === "planned" && x.request.startsWith("Put back"));
    if (!p) return NextResponse.json({ ok: false, error: "That change isn't waiting any more." }, { status: 404 });
    const note = clean(b.note);
    if (note) { p.request = `${p.request.replace(/\)(:.*)?$/, ")")}: ${note}`; await store.saveWorkspace(ws); }
    return NextResponse.json({ ok: true });
  }

  const rows = await loadLog(store, ws, { since: new Date(Date.now() - 366 * 86_400_000).toISOString() });
  const row = rows.find((r) => r.id === b.id || r.observedId === b.id);
  if (!row) return NextResponse.json({ ok: false, error: "That change isn't in the log any more." }, { status: 404 });
  const account = ws.amazon?.accounts?.find((a) => a.id === row.accountId);
  if (!account) return NextResponse.json({ ok: false, error: "That account isn't connected any more." }, { status: 404 });
  const pb = putBackPlan(row, account.country);
  if ("error" in pb) return NextResponse.json({ ok: false, error: pb.error }, { status: 400 });

  const bad = await checkPlan(account.id, pb.type, pb.details);
  if (bad) return NextResponse.json({ ok: false, error: bad }, { status: 400 });
  const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";
  const note = clean(b.note);
  const plan = newPlan({ account: account.id, by, type: pb.type, details: pb.details, summary: pb.summary, lines: pb.lines, request: `Put back a change from the log (${row.id})${note ? `: ${note}` : ""}` });
  const plans = (ws.amazon!.actionPlans ??= []);
  plans.push(plan);
  ws.amazon!.actionPlans = plans.slice(-100);
  await store.saveWorkspace(ws);
  return NextResponse.json({ ok: true, plan, account: account.id });
}
