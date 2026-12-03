import { NextResponse } from "next/server";
import { checkRule, type PriceRule } from "@/lib/reseller";
import { resellerView } from "@/lib/reseller-amazon";
import { resellerCtx } from "../ctx";

/**
 * Save the seller's min / max price and cost per SKU: { t, account, rules: { [sku]: { min?, max?, cost? } } }.
 * Blank clears a value. Rocco never prices below min or above max, and never without a min (lib/reseller.ts).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; rules?: Record<string, { min?: unknown; max?: unknown; cost?: unknown }> };
  const c = await resellerCtx(b, "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const entries = Object.entries(b.rules ?? {}).filter(([sku]) => sku && sku.length <= 200).slice(0, 500);
  if (!entries.length) return NextResponse.json({ ok: false, error: "Nothing to save." }, { status: 400 });
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const cur: Record<string, PriceRule> = { ...(fresh.reseller?.rules?.[account.id] ?? {}) };
  for (const [sku, x] of entries) {
    const r = checkRule(x);
    if (!r.ok) return NextResponse.json({ ok: false, error: `${sku}: ${r.error}` }, { status: 400 });
    if (r.rule.min === undefined && r.rule.max === undefined && r.rule.cost === undefined) delete cur[sku];
    else cur[sku] = r.rule;
  }
  fresh.reseller = { ...(fresh.reseller ?? {}), rules: { ...(fresh.reseller?.rules ?? {}), [account.id]: cur } };
  await store.saveWorkspace(fresh);
  return NextResponse.json({ ok: true, ...resellerView(fresh, account, await store.listActions(ws.id, { limit: 200 })) });
}
