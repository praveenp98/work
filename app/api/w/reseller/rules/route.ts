import { NextResponse } from "next/server";
import { checkRule, type PriceRule } from "@/lib/reseller";
import { resellerView } from "@/lib/reseller-amazon";
import { resellerCtx } from "../ctx";

/**
 * Save the seller's min / max price and cost per SKU: { t, account, rules: { [sku]: { min?, max?, cost? } } }.
 * Blank clears a value. Rocco never prices below min or above max, and never without a min (lib/reseller.ts).
 * merge: true (CSV import, min/max by rule) only sets the fields sent and keeps the rest.
 * repricer: true/false = the "I use a repricer" setting (lib/repricer.ts): the Buy Box card goes read-only.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; rules?: Record<string, { min?: unknown; max?: unknown; cost?: unknown }>; merge?: boolean; repricer?: boolean };
  const c = await resellerCtx(b, "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const entries = Object.entries(b.rules ?? {}).filter(([sku]) => sku && sku.length <= 200).slice(0, 1000);
  if (!entries.length && typeof b.repricer !== "boolean") return NextResponse.json({ ok: false, error: "Nothing to save." }, { status: 400 });
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  if (typeof b.repricer === "boolean") fresh.reseller = { ...(fresh.reseller ?? {}), repricer: { ...(fresh.reseller?.repricer ?? {}), [account.id]: b.repricer } };
  const cur: Record<string, PriceRule> = { ...(fresh.reseller?.rules?.[account.id] ?? {}) };
  for (const [sku, raw] of entries) {
    const old = cur[sku];
    const x = b.merge ? { min: raw.min ?? old?.min, max: raw.max ?? old?.max, cost: raw.cost ?? old?.cost } : raw;
    const r = checkRule(x);
    if (!r.ok) return NextResponse.json({ ok: false, error: `${sku}: ${r.error}` }, { status: 400 });
    if (r.rule.min === undefined && r.rule.max === undefined && r.rule.cost === undefined) delete cur[sku];
    else cur[sku] = r.rule;
  }
  fresh.reseller = { ...(fresh.reseller ?? {}), rules: { ...(fresh.reseller?.rules ?? {}), [account.id]: cur } };
  await store.saveWorkspace(fresh);
  return NextResponse.json({ ok: true, ...resellerView(fresh, account, await store.listActions(ws.id, { limit: 200 })) });
}
