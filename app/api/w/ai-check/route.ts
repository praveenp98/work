import { NextResponse } from "next/server";
import { outsideCheck } from "@/lib/ai-ready";
import { aiCheckProduct } from "@/lib/ai-ready-account";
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
 * Putting the new bullets live goes through the normal listing write (/api/w/products op "bullets", Undo kept).
 * Open to paying teams and the free first look (one Claude call each, `aiChecks` limit: 10 a day).
 */
export const maxDuration = 180;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; op?: string; sku?: string; asin?: string };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws) && !isAudit(ws)) return NextResponse.json({ ok: false, error: "Connect Amazon to check your products." }, { status: 402 });
  if (!datadoeOn() || !brainOn()) return NextResponse.json({ ok: false, error: "The AI shopping check is resting right now. Try again later." }, { status: 503 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account);
  if (!account) return NextResponse.json({ ok: false, error: "Pick an Amazon account." }, { status: 400 });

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
