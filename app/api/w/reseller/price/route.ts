import { asPerson } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { checkPriceWrite, minOf, r2 } from "@/lib/reseller";
import { readOnlyOf } from "@/lib/repricer";
import { noteRoccoPrice, setPrice } from "@/lib/reseller-amazon";
import { LIMIT_MSG, spend } from "@/lib/security";
import { approvedBy } from "@/lib/team";
import { logChange, resellerCtx } from "../ctx";

/**
 * One-tap price change, only after the seller's tap: { t, account, sku, price, approve: true, why: "buybox" | "aged" }.
 * Checks: a min is set (or break-even from a known cost), price inside [min, max], lower than today's price, not more
 * than half off. Then DataDoe dry run → AMAZON_LISTINGS_PRICING_UPDATE with an idempotency key → logged with the old
 * price, so Undo (/api/w/undo, lib/undo.ts) sets it back.
 */
export const maxDuration = 90;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; sku?: string; price?: number; approve?: boolean; why?: "buybox" | "aged" };
  const c = await resellerCtx(b, b.why === "aged" ? "aged" : "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const sku = String(b.sku ?? "");
  const row = ws.reseller?.stock?.[account.id]?.rows.find((s) => s.sku === sku);
  const item = ws.reseller?.buybox?.[account.id]?.items.find((i) => i.sku === sku);
  if (!row && !item) return NextResponse.json({ ok: false, error: "I can't find that SKU in your FBA stock." }, { status: 404 });
  const current = item?.price ?? row?.price;
  const rule = ws.reseller?.rules?.[account.id]?.[sku];
  // Break-even counts as the default min only for the Buy Box job, where it was computed from Amazon's fee quote.
  const min = minOf(rule, b.why === "aged" ? null : item?.breakEven).min;
  const price = r2(Number(b.price));
  const bad = checkPriceWrite({ approved: b.approve, price, current, min, max: rule?.max });
  if (bad) return NextResponse.json({ ok: false, error: bad }, { status: 400 });
  // Repricer (lib/repricer.ts): a Buy Box match would be overwritten within minutes, so the card is read-only.
  if (b.why !== "aged") { const ro = readOnlyOf(ws.reseller?.repricer?.[account.id], ws.reseller?.history?.[account.id]?.[sku]); if (ro.readOnly) return NextResponse.json({ ok: false, error: `${ro.why}. Change it in your repricer instead.` }, { status: 409 }); }
  if (current && price > current) return NextResponse.json({ ok: false, error: "Rocco only lowers prices here. Raise it in Seller Central, or Undo an earlier change." }, { status: 400 });
  // Same SKU and price in the last 10 minutes: already done (double tap, retry).
  const recent = (await store.listActions(ws.id, { limit: 100 })).find((a) => a.proposal.kind === "price" && a.proposal.target === sku && a.proposal.proposed === price && Date.now() - new Date(a.appliedAt).getTime() < 600_000);
  if (recent) return NextResponse.json({ ok: true, id: recent.id, already: true });
  if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });

  const out = await asPerson(store, ws, () => setPrice(account.id, sku, price, `rocco:${ws.id}:price:${sku}:${price}:${new Date().toISOString().slice(0, 10)}`));
  if (!out.ok) return NextResponse.json({ ok: false, error: out.error });
  const why = b.why === "aged" ? "aged stock price drop" : "Buy Box price match";
  const a = await logChange(store, ws, account, {
    code: `P-${sku}`.slice(0, 40), kind: "price", target: sku, current, proposed: price, reason: why,
    undo: current ? `Set ${sku} back to ${current.toFixed(2)} (Undo in the change log).` : "Set the old price again in Seller Central.",
  }, `Rocco · ${why}${await approvedBy(ws)}`);

  // Show the new price right away (the next check confirms it with Amazon).
  const f = (await store.getWorkspaceById(ws.id)) ?? ws;
  const it = f.reseller?.buybox?.[account.id]?.items.find((i) => i.sku === sku);
  if (it) it.price = price;
  const rw = f.reseller?.stock?.[account.id]?.rows.find((s) => s.sku === sku);
  if (rw) rw.price = price;
  await store.saveWorkspace(f);
  await noteRoccoPrice(store, ws.id, account.id, [{ sku, price }]).catch(() => undefined);
  return NextResponse.json({ ok: true, id: a.id, pending: !!out.pending, from: current, to: price });
}
