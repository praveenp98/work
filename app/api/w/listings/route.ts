import { NextResponse } from "next/server";
import { hasAccess, isAudit } from "@/lib/access";
import { datadoeOn } from "@/lib/datadoe";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { allow } from "@/lib/human";
import { addOwnEvent, planAccount, publishMonth, removeOwnEvent, skipMonth, undoMonth } from "@/lib/listing-calendar";
import { refusal } from "@/lib/plan-gate";
import { permit } from "@/lib/roles";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Listing calendar (docs/LISTING-CALENDAR.md), one connected account:
 *  { t, account, op: "plan", sku? }                          plan this month now (read only: SQP, BA, live listing)
 *  { t, account, op: "approve", sku, parts, bullets?, keywords? }  put the approved parts live (bullets / backend terms), Undo kept
 *  { t, account, op: "skip", sku }                           skip this month for the product
 *  { t, account, op: "undo", sku }                           put last month's text back
 *  { t, account, op: "event_add", name, month, day, sku?, words? }  one of your own events (repeats yearly; sku empty = all)
 *  { t, account, op: "event_remove", id }                    remove it
 * Own events are settings: nothing changes in Amazon. The next plan uses them.
 * The free first look can plan (it's the "see your own listing, fixed" moment); every change needs Hire Rocco.
 */
export const maxDuration = 300;

type Body = { t?: string; account?: string; op?: string; sku?: string; parts?: unknown; bullets?: unknown; keywords?: unknown; id?: unknown; name?: unknown; month?: unknown; day?: unknown; words?: unknown };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!datadoeOn() || !ws.amazon?.accounts?.length) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  const account = ws.amazon.accounts.find((a) => a.id === b.account) ?? ws.amazon.accounts[0];
  const sku = String(b.sku ?? "").trim().slice(0, 64);
  const op = String(b.op ?? "");
  if (!allow(`listings:${ws.id}`, 30, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });

  if (op === "plan") {
    if (!hasAccess(ws) && !isAudit(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to plan your listings." }, { status: 402 });
    { const no = refusal(ws, "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); }
    if (!(await spend(store, ws, "listingCal"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.listingCal }, { status: 429 });
    const r = await planAccount(store, ws.id, account, new Date(), { force: true, sku: sku || undefined });
    trackServer(ws.id, "listing_month_planned", { products: r.planned.length });
    const fresh = await store.getWorkspaceById(ws.id);
    return NextResponse.json({ ok: r.planned.length > 0, ...r, months: fresh?.amazon?.listingPlan?.[account.id] ?? {}, ...(r.planned.length ? {} : { error: r.errors[0] ?? "Nothing to plan yet." }) });
  }

  if (op === "event_add" || op === "event_remove") {
    if (!hasAccess(ws) && !isAudit(ws)) return NextResponse.json({ ok: false, error: "Start Rocco Listings to add your own events." }, { status: 402 });
    { const no = refusal(ws, "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); }
    const r = op === "event_add"
      ? await addOwnEvent(store, ws, account.id, { name: b.name, month: b.month, day: b.day, sku: b.sku, words: b.words })
      : await removeOwnEvent(store, ws, account.id, String(b.id ?? ""));
    if (r.ok && op === "event_add") trackServer(ws.id, "listing_event_added", {});
    return NextResponse.json(r, { status: r.ok ? 200 : 400 });
  }

  if (!sku) return NextResponse.json({ ok: false, error: "Pick a product." }, { status: 400 });
  if (isAudit(ws)) return NextResponse.json({ ok: false, audit: true, error: AUDIT_READ_ONLY }, { status: 402 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Hire Rocco to change your listings." }, { status: 402 });
  { const no = refusal(ws, "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); }

  if (op === "skip") {
    const ok = await skipMonth(store, ws, account.id, sku);
    return NextResponse.json({ ok, ...(ok ? {} : { error: "There's no draft to skip." }) });
  }
  { const no = await permit(ws, "approve"); if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 }); }
  const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";

  if (op === "approve") {
    const parts = (Array.isArray(b.parts) ? b.parts : []).filter((p): p is "bullets" | "keywords" => p === "bullets" || p === "keywords");
    const bullets = Array.isArray(b.bullets) ? b.bullets.map((x) => String(x).trim().slice(0, 500)).filter(Boolean).slice(0, 10) : undefined;
    const keywords = typeof b.keywords === "string" ? b.keywords.slice(0, 300) : undefined;
    const r = await publishMonth(store, ws, account, sku, parts, `${by} (listing calendar)`, { bullets, keywords });
    if (r.ok) trackServer(ws.id, "listing_month_live", { parts: r.lines.filter((l) => l.ok).length });
    const fresh = await store.getWorkspaceById(ws.id);
    return NextResponse.json({ ...r, month: fresh?.amazon?.listingPlan?.[account.id]?.[sku] }, { status: r.ok ? 200 : 400 });
  }
  if (op === "undo") {
    const r = await undoMonth(store, ws, account, sku);
    const fresh = await store.getWorkspaceById(ws.id);
    return NextResponse.json({ ...r, month: fresh?.amazon?.listingPlan?.[account.id]?.[sku] }, { status: r.ok ? 200 : 400 });
  }
  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
