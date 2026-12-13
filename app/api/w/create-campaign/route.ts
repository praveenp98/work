import { asPerson } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { refusal } from "@/lib/plan-gate";
import { hasAccess } from "@/lib/access";
import { createExactCampaign } from "@/lib/create-campaign";
import { createDefenseCampaign, createRankCampaign } from "@/lib/pro-apply";
import { datadoeOn } from "@/lib/datadoe";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { hostOf, planOf, trackServer } from "@/lib/track-server";
import { applyChanges, latestRuns, loadWorkspace } from "@/lib/workspace";

/** "Create campaign" on the New exact campaign job (H codes), the brand defense job (E codes) and the searches-to-rank-for job (R/K codes, lib/pro-apply.ts):
 *  approved by the tap, logged, results judged after 2 weeks. */
export const maxDuration = 300;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; brand?: string; codes?: unknown };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  const codes = Array.isArray(b.codes) ? b.codes.map(String).map((c) => c.toUpperCase()).filter((c) => /^[HERK]\d{1,3}$/.test(c)).slice(0, 25) : [];
  if (!store || !ws || !codes.length) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to make changes." }, { status: 402 });
  { const no = refusal(ws, "ads"); if (no) return NextResponse.json(no.body, { status: no.status }); } // Rocco Reseller (lib/plan-gate.ts)
  const brand = b.brand || Object.keys(ws.brands)[0] || "main";
  const account = ws.amazon?.accounts?.find((a) => a.name === brand) ?? ws.amazon?.accounts?.[0];
  if (!datadoeOn() || !account) return NextResponse.json({ ok: false, error: "Connect your Amazon first." }, { status: 400 });
  if (!(await spend(store, ws, "campaigns"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.campaigns }, { status: 429 });
  const runs = await latestRuns(store, ws, brand);
  const props = runs.flatMap((r) => r.proposals.map((p) => ({ p, runId: r.id }))).filter((x) => codes.includes(x.p.code));
  // One kind per tap (a job card only holds one kind).
  const kind = props.length > 0 && props.every((x) => x.p.kind === "defense") ? "defense" : props.length > 0 && props.every((x) => x.p.kind === "rank") ? "rank" : "new_campaign";
  const defense = kind === "defense";
  if (props.length) trackServer(ws.id, "job_approved", { kind, mode: "create", changes: props.length, host: hostOf(req), plan: planOf(ws) });
  const key = `rocco:${ws.id}:create:${codes.join(",")}`;
  const make = kind === "defense" ? createDefenseCampaign : kind === "rank" ? createRankCampaign : createExactCampaign;
  const r = await asPerson(store, ws, () => make({ id: account.id, country: account.country }, props.map((x) => x.p), key));
  // The new campaign's ID rides on each change so Undo can pause it (lib/undo.ts).
  const patch = (defense || kind === "rank") && r.campaignId ? Object.fromEntries(props.map((x) => [x.p.code, { ids: { ...(x.p.ids ?? {}), campaignId: r.campaignId } }])) : undefined;
  if (r.status === "applied") await applyChanges(store, ws, props.map((x) => x.p.code), { brand, patch, note: `${defense ? "brand defense campaign" : kind === "rank" ? "rank campaign" : "new exact campaign"} made by Rocco in Amazon (${r.done.join(", ")})${await approvedBy(ws)}` });
  return NextResponse.json({ ok: true, ...r, codes: props.map((x) => x.p.code) });
}
