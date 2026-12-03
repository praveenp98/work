import { NextResponse } from "next/server";
import { checkMinMaxRule, rulePreview, type MaxMode } from "@/lib/reseller-bulk";
import { currencyCode, fees, resellerView } from "@/lib/reseller-amazon";
import { LIMIT_MSG, spend } from "@/lib/security";
import { resellerCtx } from "../../ctx";

/**
 * Min/max by rule, preview only (nothing is saved): { t, account, roiPct, maxMode: "none"|"min"|"price", y }.
 * min = buy cost + Amazon fees + X% ROI, for every SKU with a known cost (typed, imported, or COGS from the profit
 * table). One AMAZON_LISTINGS_FEES_ESTIMATE read for ≤ 100 SKUs at today's price (0.5 DataDoe token), counted against
 * LIMITS.resellerReads. The seller saves the previewed table through /api/w/reseller/rules (merge).
 */
export const maxDuration = 90;
const CAP = 100;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; roiPct?: unknown; maxMode?: unknown; y?: unknown };
  const c = await resellerCtx(b, "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const rule = { roiPct: Number(b.roiPct), maxMode: (["none", "min", "price"].includes(String(b.maxMode)) ? String(b.maxMode) : "none") as MaxMode, y: b.y == null || b.y === "" ? undefined : Number(b.y) };
  const bad = checkMinMaxRule(rule);
  if (bad) return NextResponse.json({ ok: false, error: bad }, { status: 400 });
  const table = resellerView(ws, account).table;
  const withCost = table.filter((r) => r.cost && r.price);
  if (!withCost.length) return NextResponse.json({ ok: false, error: "No SKU has a buy cost and a price yet. Type costs in the table or import a CSV first." }, { status: 400 });
  if (!(await spend(store, ws, "resellerReads", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.resellerReads }, { status: 429 });
  const asked = withCost.slice(0, CAP);
  const q = await fees(account.id, currencyCode(account.country), asked.map((r) => ({ id: r.sku, type: "SKU" as const, price: r.price! })));
  const rows = rulePreview(asked, q, rule);
  return NextResponse.json({ ok: true, rule, rows, more: Math.max(0, withCost.length - CAP), noCost: table.filter((r) => !r.cost).length, quoted: q.size });
}
