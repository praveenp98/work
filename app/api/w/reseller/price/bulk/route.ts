import { asPerson } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { checkPriceWrite } from "@/lib/reseller";
import { bulkPlan } from "@/lib/reseller-bulk";
import { noteRoccoPrice, resellerView, setPrice } from "@/lib/reseller-amazon";
import { LIMITS, LIMIT_MSG, spend, within } from "@/lib/security";
import { approvedBy } from "@/lib/team";
import { logChange, resellerCtx } from "../../ctx";

/**
 * "Match all N within your min/max": { t, account, approve: true, skus?: string[] } (skus = the ones the seller saw).
 * One tap from the seller approves the list; each SKU then goes exactly like a single match: checked again
 * (checkPriceWrite), DataDoe dry run → live AMAZON_LISTINGS_PRICING_UPDATE with its own idempotency key, one change-log
 * entry per SKU (each with its own Undo). Skipped, with the reason: repricer read-only SKUs, no min, no match inside
 * min/max, sent in the last 10 minutes, past the team's daily write limit (lib/security LIMITS.writes).
 */
export const maxDuration = 300;
const BUDGET_MS = 240_000; // stop starting new changes after 4 minutes; the rest are listed as "tap again"

export async function POST(req: Request) {
  const started = Date.now();
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; approve?: boolean; skus?: unknown };
  const c = await resellerCtx(b, "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  if (b.approve !== true) return NextResponse.json({ ok: false, error: "Tap the button to approve these prices. Rocco never changes a price on its own." }, { status: 400 });
  const view = resellerView(ws, account);
  const items = view.buybox?.items ?? [];
  if (!items.length) return NextResponse.json({ ok: false, error: "Check the Buy Box first." }, { status: 400 });
  const tenMin = Date.now() - 600_000;
  const recent = (await store.listActions(ws.id, { limit: 200 })).filter((a) => a.proposal.kind === "price" && new Date(a.appliedAt).getTime() > tenMin && typeof a.proposal.proposed === "number").map((a) => ({ sku: a.proposal.target, price: a.proposal.proposed as number }));
  const room = LIMITS.writes.max - within(ws.limits?.writes, 0, LIMITS.writes.max, LIMITS.writes.hours).kept.length;
  const only = Array.isArray(b.skus) ? b.skus.map(String).slice(0, 100) : undefined;
  const plan = bulkPlan(items, { room, recent, only });
  if (!plan.go.length) return NextResponse.json({ ok: true, done: [], failed: [], skipped: plan.skipped });

  const by = await approvedBy(ws);
  const done: { sku: string; from: number; to: number; id: string; pending: boolean }[] = [], failed: { sku: string; why: string }[] = [];
  const skipped = [...plan.skipped];
  const day = new Date().toISOString().slice(0, 10);
  for (const g of plan.go) {
    if (Date.now() - started > BUDGET_MS) { skipped.push({ sku: g.sku, why: "Out of time for this tap: tap Match all again for the rest" }); continue; }
    const it = items.find((i) => i.sku === g.sku)!;
    const bad = checkPriceWrite({ approved: true, price: g.to, current: g.from, min: it.min, max: it.max });
    if (bad) { skipped.push({ sku: g.sku, why: bad }); continue; }
    if (!(await spend(store, ws, "writes", 1))) { skipped.push({ sku: g.sku, why: LIMIT_MSG.writes }); continue; }
    const out = await asPerson(store, ws, () => setPrice(account.id, g.sku, g.to, `rocco:${ws.id}:price:${g.sku}:${g.to}:${day}`, 4));
    if (!out.ok) { failed.push({ sku: g.sku, why: out.error ?? "Amazon didn't take it." }); continue; }
    const a = await logChange(store, ws, account, {
      code: `P-${g.sku}`.slice(0, 40), kind: "price", target: g.sku, current: g.from, proposed: g.to, reason: "Buy Box price match (match all)",
      undo: `Set ${g.sku} back to ${g.from.toFixed(2)} (Undo in the change log).`,
    }, `Rocco · Buy Box price match, match all${by}`);
    done.push({ ...g, id: a.id, pending: !!out.pending });
  }

  if (done.length) {
    // Show the new prices right away (the next check confirms them with Amazon), and remember them as Rocco's own.
    const f = (await store.getWorkspaceById(ws.id)) ?? ws;
    for (const d of done) {
      const it = f.reseller?.buybox?.[account.id]?.items.find((i) => i.sku === d.sku); if (it) it.price = d.to;
      const rw = f.reseller?.stock?.[account.id]?.rows.find((s) => s.sku === d.sku); if (rw) rw.price = d.to;
    }
    await store.saveWorkspace(f);
    await noteRoccoPrice(store, ws.id, account.id, done.map((d) => ({ sku: d.sku, price: d.to }))).catch(() => undefined);
  }
  return NextResponse.json({ ok: true, done, failed, skipped });
}
