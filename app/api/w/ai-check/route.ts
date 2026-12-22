import { NextResponse } from "next/server";
import { outsideCheck } from "@/lib/ai-ready";
import { aiCheckProduct } from "@/lib/ai-ready-account";
import { detailsCheck, fillDetails } from "@/lib/ai-details-account";
import { undoListingEdit } from "@/lib/listing-write";
import { refusal } from "@/lib/plan-gate";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { hasAccess, isAudit } from "@/lib/access";
import { brainOn } from "@/lib/brain";
import { datadoeOn } from "@/lib/datadoe";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * AI shopping check for a product in a connected account (Products page card, lib/ai-ready-account.ts). Read only:
 *  { t, account, op: "check", sku }      the live listing + the shopper searches for it → score, questions, fixes
 *  { t, account, op: "outside", asin }   "what Claude said today" for that product's 3 shopper prompts
 *  { t, account, op: "details", sku }    product details AI reads: which catalog fields are empty + quoted suggestions
 *  { t, account, op: "fill", asin, values: { field: [values] } }   fill empty fields after the seller's yes (write)
 *  { t, account, op: "undo_detail", edit }                         delete exactly what Rocco filled (write)
 * Putting the new bullets live goes through the normal listing write (/api/w/products op "bullets", Undo kept).
 * Open to paying teams and the free first look (one Claude call each, `aiChecks` limit: 10 a day).
 */
export const maxDuration = 180;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; op?: string; sku?: string; asin?: string; values?: Record<string, string[]>; edit?: string };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws) && !isAudit(ws)) return NextResponse.json({ ok: false, error: "Connect Amazon to check your products." }, { status: 402 });
  if (!datadoeOn() || !brainOn()) return NextResponse.json({ ok: false, error: "The AI shopping check is resting right now. Try again later." }, { status: 503 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account);
  if (!account) return NextResponse.json({ ok: false, error: "Pick an Amazon account." }, { status: 400 });

  if (b.op === "fill" || b.op === "undo_detail") {
    // Writes: a paying plan with listing changes (Hire Rocco, Agency, Rocco Listings); the free first look opens the hire sheet.
    if (!hasAccess(ws)) return NextResponse.json({ ok: false, audit: true, error: AUDIT_READ_ONLY }, { status: 402 });
    const no = refusal(ws, "listings_copy");
    if (no) return NextResponse.json(no.body, { status: no.status });
    if (b.op === "undo_detail") {
      const r = await undoListingEdit(store, ws, account, String(b.edit ?? ""));
      return NextResponse.json(r, { status: r.ok ? 200 : r.status ?? 502 });
    }
    const values = Object.fromEntries(Object.entries(b.values ?? {}).slice(0, 12).map(([k, v]) => [String(k), (Array.isArray(v) ? v : [v]).map(String).slice(0, 10)]));
    const r = await fillDetails(store, ws, account, String(b.asin ?? ""), values, "the team (AI shopping page)");
    if (r.ok) trackServer(ws.id, "ai_details_fill", { fields: r.edits?.length ?? 0 });
    return NextResponse.json({ ok: r.ok, error: r.error, warnings: r.warnings, edits: r.edits?.map((e) => ({ id: e.id, attribute: e.attribute, after: e.after, status: e.status })) }, { status: r.ok ? 200 : r.status ?? 502 });
  }

  if (b.op === "details") {
    const sku = String(b.sku ?? "").trim();
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!(await spend(store, ws, "aiChecks"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.aiChecks }, { status: 429 });
    const r = await detailsCheck(store, ws, account, sku);
    if (!r.ok) return NextResponse.json({ ok: false, error: r.error, off: r.off }, { status: r.off ? 409 : 502 });
    trackServer(ws.id, "ai_details", { filled: r.result.filled, total: r.result.total });
    return NextResponse.json({ ok: true, result: r.result });
  }

  if (b.op === "outside") {
    const r = ws.amazon?.aiReady?.[account.id]?.[String(b.asin ?? "")];
    if (!r?.prompts.length || !r.brand) return NextResponse.json({ ok: false, error: "Run the check first; it needs the product's brand." }, { status: 400 });
    if (!(await spend(store, ws, "aiChecks"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.aiChecks }, { status: 429 });
    const out = await outsideCheck(r.brand, r.prompts);
    if (!out) return NextResponse.json({ ok: false, error: "Claude didn't answer just now. Try again in a minute." }, { status: 502 });
    const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
    const saved = fresh.amazon?.aiReady?.[account.id]?.[String(b.asin)];
    if (saved) { saved.outside = out; await store.saveWorkspace(fresh); }
    return NextResponse.json({ ok: true, outside: out });
  }

  const sku = String(b.sku ?? "").trim();
  if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
  if (!(await spend(store, ws, "aiChecks"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.aiChecks }, { status: 429 });
  const r = await aiCheckProduct(store, ws, account, sku);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: 502 });
  trackServer(ws.id, "ai_check", { score: r.result.score.answered, total: r.result.score.total, searches: r.result.searches });
  return NextResponse.json({ ok: true, result: r.result });
}
