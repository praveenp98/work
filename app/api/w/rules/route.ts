import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { hasAccess } from "@/lib/access";
import { loadWorkspace } from "@/lib/workspace";
import { cleanRule, ruleActivity, rulesOf } from "@/lib/controls";
import { permit, whoIsActing } from "@/lib/roles";
import { displayName } from "@/lib/team";

/**
 * Auto-approve rules (lib/controls.ts): list with what each rule made, create, update, delete.
 * Owner and approvers only; every change is written to the control log. Limits are clamped to the hard caps.
 */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t");
  const store = getStore();
  const ws = store && t ? await loadWorkspace(store, t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  const rules = rulesOf(ws);
  return NextResponse.json({ ok: true, rules, activity: ruleActivity(await store.listActions(ws.id), rules) });
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; rule?: unknown; remove?: string };
  const store = getStore();
  const ws = store && typeof b.t === "string" ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to set auto-approve rules." }, { status: 402 });
  const no = await permit(ws, "approve");
  if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 });
  const me = await whoIsActing(ws);
  const by = me.email ? displayName(ws, me.email) : "the team's private link";
  // The old ladder levels become real rules the first time anyone edits rules.
  const rules = rulesOf(ws).map((r) => ({ ...r }));
  const at = new Date().toISOString();
  let what: string;
  if (typeof b.remove === "string") {
    const r = rules.find((x) => x.id === b.remove);
    if (!r) return NextResponse.json({ ok: false, error: "No such rule." }, { status: 404 });
    ws.autoRules = rules.filter((x) => x.id !== r.id);
    what = `deleted auto-approve rule "${r.name}"`;
  } else {
    const r = cleanRule((b.rule ?? {}) as Parameters<typeof cleanRule>[0], by, (ws.amazon?.accounts ?? []).map((a) => a.id));
    if (!r) return NextResponse.json({ ok: false, error: "Pick at least one kind of change and an account." }, { status: 400 });
    const i = rules.findIndex((x) => x.id === r.id);
    if (i >= 0) { r.createdBy = rules[i].createdBy; r.createdAt = rules[i].createdAt; r.updatedAt = at; rules[i] = r; what = `changed auto-approve rule "${r.name}"`; }
    else { if (rules.length >= 20) return NextResponse.json({ ok: false, error: "20 rules is the most." }, { status: 400 }); r.createdBy = by; r.createdAt = at; rules.push(r); what = `added auto-approve rule "${r.name}"`; }
    ws.autoRules = rules;
  }
  ws.autonomy = "approve"; // rules replace the old ladder
  ws.controlLog = [...(ws.controlLog ?? []), { at, by, what }].slice(-500);
  await store.saveWorkspace(ws);
  return NextResponse.json({ ok: true, rules: ws.autoRules });
}
