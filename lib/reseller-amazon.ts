import Papa from "papaparse";
import { hasAccess } from "./access";
import { currencyOf } from "./currency";
import { runAction, waitForAction } from "./datadoe";
import { exportCsv, findSource, type Pull } from "./datadoe-sync";
import {
  BUYBOX_TTL_H, agedPlan, breakEven, buyBoxCandidates, buyBoxItems, dropPrice, fresh, matchPrice, minOf, parseCompetitive, parseFees, parseStock, priceBody, removalBody,
  resellerLine, sourcingResults, stockoutSoon, sellPrice, type BuyBoxItem, type Competitive, type Disposition, type ResellerState, type ReturnAddress, type SourcingInput, type SourcingResult, type StockRow,
} from "./reseller";
import { lossReasons, notePrices, readOnlyOf } from "./repricer";
import type { Store, Workspace } from "./store/types";
import { tierOf } from "./tier";

/**
 * Live DataDoe calls for the reseller features (pure logic: lib/reseller.ts). Reads cost DataDoe tokens, so they are
 * cached on the workspace and capped per team (lib/security LIMITS.resellerReads / sourcing). Writes go dry run → live
 * with an idempotency key, only after the seller's tap, and are logged by the routes (app/api/w/reseller/*).
 */

/** Inventory health columns for a manual stock refresh (the daily pull exports the same ones, lib/datadoe-sync). */
export const STOCK_PULL: Pull = {
  kind: "inventory", table: "amazon_fba_inventory_health", query: "fba stock", days: 3, shape: "latest_by_sku",
  cols: Object.fromEntries([
    "date", "sku", "child_asin", "product_name", "available", "units_shipped_t30", "inbound_quantity", "marketplace_seller_id", "your_price", "featuredoffer_price",
    "inv_age_91_to_180_days", "inv_age_181_to_270_days", "inv_age_271_to_365_days", "inv_age_366_to_455_days", "inv_age_456_plus_days", "estimated_storage_cost_next_month",
    "recommended_action", "recommended_sales_price", "recommended_removal_quantity", "estimated_ais_181_210_days", "estimated_ais_211_240_days", "estimated_ais_241_270_days",
    "estimated_ais_271_300_days", "estimated_ais_301_330_days", "estimated_ais_331_365_days", "estimated_ais_366_455_days", "estimated_ais_456_plus_days",
  ].map((c) => [c, c])),
};

export const currencyCode = (country?: string) => currencyOf(country).code;

/** Plain English for DataDoe/Amazon refusals. */
export function explainWrite(e: string | undefined, what: "price" | "removal" | "read"): string {
  const s = String(e ?? "");
  const name = what === "price" ? "AMAZON_LISTINGS_PRICING_UPDATE" : what === "removal" ? "AMAZON_FBA_REMOVAL_ORDERS_ADD" : "the Listings read actions";
  if (/not enabled|disabled|not allowed for this organization/i.test(s)) return `This is switched off in DataDoe. Owner: DataDoe → Settings → Actions → turn on ${name}.`;
  if (/read.?only|access level|permission/i.test(s)) return "This Amazon account is connected read-only. Reconnect it with read & write access.";
  return s ? `Amazon didn't accept it: ${s.slice(0, 200)}` : "Something went wrong. Nothing was changed.";
}

/** A read Action, waited for. */
async function read(accountId: string, type: string, details: Record<string, unknown>, tag: string): Promise<{ ok: true; result: unknown } | { ok: false; error: string }> {
  const r = await runAction(accountId, type, details, { idempotencyKey: `rocco:${accountId}:${tag}:${Date.now().toString(36)}` });
  if (!r.ok || !r.id) return { ok: false, error: explainWrite(r.error, "read") };
  const done = await waitForAction(r.id, 25);
  if (!done) return { ok: false, error: "Amazon is slow to answer. Try again in a minute." };
  if (/FAIL|ERROR|REJECT/i.test(done.status)) return { ok: false, error: explainWrite(JSON.stringify(done.error ?? done.result), "read") };
  return { ok: true, result: done.result };
}

/** One export of FBA Inventory Health for this account (~2 tokens). */
export async function pullStock(accountId: string, now = new Date()): Promise<{ rows: StockRow[]; sellerId?: string } | { error: string }> {
  const src = await findSource(accountId, STOCK_PULL).catch(() => null);
  if (!src) return { error: "Amazon hasn't sent your FBA inventory report yet. It's in DataDoe a few hours after connecting." };
  const rows = Papa.parse<Record<string, unknown>>(await exportCsv(accountId, src, STOCK_PULL, now), { header: true, skipEmptyLines: true }).data;
  return parseStock(rows);
}

export async function competitive(accountId: string, asins: string[]): Promise<{ ok: true; map: Map<string, Competitive> } | { ok: false; error: string }> {
  const list = [...new Set(asins)].slice(0, 60);
  if (!list.length) return { ok: true, map: new Map() };
  const r = await read(accountId, "AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND", { competitiveSummaries: list.map((asin) => ({ asin })) }, "cs");
  return r.ok ? { ok: true, map: parseCompetitive(r.result) } : r;
}

export async function fees(accountId: string, currency: string, asks: { id: string; type: "ASIN" | "SKU"; price: number }[]) {
  const list = asks.filter((a) => a.price > 0).slice(0, 100);
  if (!list.length) return new Map<string, import("./reseller").FeeQuote>();
  const r = await read(accountId, "AMAZON_LISTINGS_FEES_ESTIMATE", { feesEstimates: list.map((a) => ({ identifierType: a.type, identifier: a.id, isFBA: true, currency, listingPriceValue: Math.round(a.price * 100) / 100, shippingPriceValue: 0 })) }, "fees");
  return r.ok ? parseFees(r.result, Object.fromEntries(list.map((a) => [a.id, Math.round(a.price * 100) / 100]))) : new Map();
}

/** Cost per unit for a SKU: what the seller typed here, else COGS ÷ units from the profit table (lib/profit.ts). */
export function costOf(ws: Workspace, account: string, sku: string): number | undefined {
  const typed = ws.reseller?.rules?.[account]?.[sku]?.cost;
  if (typed) return typed;
  const p = ws.amazon?.products?.[account]?.items.find((x) => x.sku === sku);
  return p && !p.cogsMissing && p.units > 0 && p.cogs > 0 ? Math.round((p.cogs / p.units) * 100) / 100 : undefined;
}

/**
 * Buy Box check for one account: one competitive summary for ≤ 20 SKUs, plus one fees estimate (break-even) for the
 * lost ones whose cost is known and whose min isn't set. Saves the result on the workspace.
 */
export async function checkBuyBox(store: Store, ws: Workspace, account: { id: string; country: string }, now = new Date()): Promise<NonNullable<ResellerState["buybox"]>[string]> {
  const stock = ws.reseller?.stock?.[account.id];
  const cand = buyBoxCandidates(stock?.rows ?? []);
  let rec: NonNullable<ResellerState["buybox"]>[string];
  if (!cand.length) rec = { at: now.toISOString(), items: [], checked: 0, error: stock ? "No SKUs in stock at Amazon to check." : "Your FBA stock hasn't loaded yet." };
  else {
    const cs = await competitive(account.id, cand.map((s) => s.asin));
    if (!cs.ok) rec = { at: now.toISOString(), items: [], checked: 0, error: cs.error };
    else {
      const items: BuyBoxItem[] = buyBoxItems(cand, cs.map, stock?.sellerId);
      const rules = ws.reseller?.rules?.[account.id] ?? {};
      const needBe = items.filter((i) => (i.state === "lost" || i.state === "shared") && !rules[i.sku]?.min && costOf(ws, account.id, i.sku) && i.winner);
      if (needBe.length) {
        const q = await fees(account.id, currencyCode(account.country), needBe.map((i) => ({ id: i.sku, type: "SKU" as const, price: i.winner!.landed - i.ownShip })));
        for (const i of needBe) { const f = q.get(i.sku); const be = f ? breakEven(costOf(ws, account.id, i.sku)!, f) : null; if (be) i.breakEven = be; }
      }
      rec = { at: now.toISOString(), items, checked: cand.length };
    }
  }
  const freshWs = (await store.getWorkspaceById(ws.id)) ?? ws;
  // Live own prices → the price history repricer detection reads (lib/repricer.ts). Only offers Amazon returned as ours.
  const hist = rec.items.length ? notePrices(freshWs.reseller?.history?.[account.id], rec.items.filter((i) => i.ownSeen).map((i) => ({ sku: i.sku, price: i.price })), rec.at) : freshWs.reseller?.history?.[account.id];
  freshWs.reseller = { ...(freshWs.reseller ?? {}), buybox: { ...(freshWs.reseller?.buybox ?? {}), [account.id]: rec }, ...(hist ? { history: { ...(freshWs.reseller?.history ?? {}), [account.id]: hist } } : {}) };
  await store.saveWorkspace(freshWs);
  ws.reseller = freshWs.reseller;
  return rec;
}

/**
 * Morning check (cron, before the daily text): Rocco Reseller teams only (full-plan teams check from the dashboard),
 * paid or trial, when the last check is older than the cache. Never longer than `ms`.
 */
export async function morningBuyBox(store: Store, wsId: string, accountId: string, ms = 90_000): Promise<void> {
  const ws = await store.getWorkspaceById(wsId);
  const account = ws?.amazon?.accounts?.find((a) => a.id === accountId);
  // Rocco Agency includes the Reseller jobs, so its accounts get the morning check too.
  if (!ws || !account || (tierOf(ws) !== "reseller" && tierOf(ws) !== "agency") || !hasAccess(ws)) return;
  if (fresh(ws.reseller?.buybox?.[accountId]?.at, BUYBOX_TTL_H)) return;
  await Promise.race([checkBuyBox(store, ws, account).catch(() => null), new Promise((r) => setTimeout(r, ms))]);
}

/** Sourcing check: one competitive summary + one fees estimate (at each ASIN's sell price) for ≤ 50 ASINs. */
export async function sourcingCheck(accountId: string, country: string, items: SourcingInput[]): Promise<{ ok: true; results: SourcingResult[] } | { ok: false; error: string }> {
  const cs = await competitive(accountId, items.map((i) => i.asin));
  if (!cs.ok) return cs;
  const asks = items.map((i) => ({ id: i.asin, type: "ASIN" as const, price: sellPrice(cs.map.get(i.asin))?.price ?? 0 }));
  const q = await fees(accountId, currencyCode(country), asks);
  return { ok: true, results: sourcingResults(items, cs.map, q) };
}

export interface WriteOut { ok: boolean; pending?: boolean; actionId?: string; error?: string }

/** Dry run (free, DataDoe validates) → live with an idempotency key → wait for Amazon. */
async function write(accountId: string, type: string, details: Record<string, unknown>, key: string, what: "price" | "removal", tries = 20): Promise<WriteOut> {
  const dry = await runAction(accountId, type, details, { dryRun: true });
  if (!dry.ok) return { ok: false, error: explainWrite(dry.error, what) };
  const live = await runAction(accountId, type, details, { idempotencyKey: key });
  if (!live.ok || !live.id) return { ok: false, error: explainWrite(live.error, what) };
  const done = await waitForAction(live.id, tries);
  if (!done) return { ok: true, pending: true, actionId: live.id };
  if (/FAIL|ERROR|REJECT/i.test(done.status)) return { ok: false, actionId: live.id, error: explainWrite(JSON.stringify(done.error ?? done.result), what) };
  return { ok: true, actionId: live.id };
}

/** `tries` = how long to wait for Amazon (×3 s) before answering "still applying" (bulk matches wait less). */
export const setPrice = (accountId: string, sku: string, price: number, key: string, tries = 20) => write(accountId, "AMAZON_LISTINGS_PRICING_UPDATE", priceBody(sku, price), key, "price", tries);

/** Remember prices Rocco itself set (match, aged drop, undo), so repricer detection can tell them from a repricer's. */
export async function noteRoccoPrice(store: Store, wsId: string, accountId: string, changes: { sku: string; price: number }[], now = new Date()): Promise<void> {
  const f = await store.getWorkspaceById(wsId);
  if (!f || !changes.length) return;
  const hist = notePrices(f.reseller?.history?.[accountId], changes, now.toISOString(), "rocco");
  f.reseller = { ...(f.reseller ?? {}), history: { ...(f.reseller?.history ?? {}), [accountId]: hist } };
  await store.saveWorkspace(f);
}
export const createRemoval = (accountId: string, o: { id: string; sku: string; qty: number; disposition: Disposition; address?: ReturnAddress }, key: string) => write(accountId, "AMAZON_FBA_REMOVAL_ORDERS_ADD", removalBody(o), key, "removal");

/** What the dashboard shows: Buy Box items with the match price, aged stock with the price drop, stock running out, the min/max table. */
export function resellerView(ws: Workspace, account: { id: string; name: string; country: string }, recent: import("./store/types").Action[] = []) {
  const rules = ws.reseller?.rules?.[account.id] ?? {};
  const stock = ws.reseller?.stock?.[account.id];
  const rows = stock?.rows ?? [];
  const bb = ws.reseller?.buybox?.[account.id];
  const repricer = !!ws.reseller?.repricer?.[account.id];
  const look = ws.amazon?.firstLook?.[account.id];
  const fmt = (n: number) => `${currencyOf(account.country).symbol}${n.toFixed(2)}`;
  const buybox = bb ? {
    at: bb.at, checked: bb.checked, error: bb.error,
    items: bb.items.map((i) => {
      const m = minOf(rules[i.sku], i.breakEven);
      // Repricer (lib/repricer.ts): the team's toggle or evidence in the price history → read-only, with why it keeps losing.
      const ro = readOnlyOf(repricer, ws.reseller?.history?.[account.id]?.[i.sku]);
      const reasons = ro.readOnly && i.state !== "won" ? lossReasons({ ...i, min: m.min, listingStatus: look?.status?.[i.sku] }, fmt).map((x) => x.text) : [];
      return { ...i, min: m.min, minSource: m.source, max: rules[i.sku]?.max, cost: costOf(ws, account.id, i.sku), match: matchPrice({ current: i.price, featuredLanded: i.winner?.landed, ownShip: i.ownShip, min: m.min, max: rules[i.sku]?.max }), readOnly: ro.readOnly, readOnlyWhy: ro.why, reasons };
    }),
  } : null;
  const aged = agedPlan(rows);
  return {
    account, sellerKnown: !!stock?.sellerId, stockAt: stock?.at ?? null, buybox, repricer,
    // Listings snapshot (first look): out of stock with nothing inbound, stranded, inactive (SKU counts + a few names).
    look: look && !look.error ? { at: look.at, ...(look.counts ?? { oos: 0, stranded: 0, inactive: 0 }), items: Object.fromEntries(look.findings.filter((f) => ["oos", "stranded", "inactive"].includes(f.id)).map((f) => [f.id, f.items.slice(0, 6)])) as Partial<Record<"oos" | "stranded" | "inactive", { sku: string; name: string }[]>> } : null,
    aged: { units: aged.units, fees: aged.fees, next: aged.next, items: aged.items.slice(0, 25).map((a) => ({ ...a, min: rules[a.sku]?.min, drop: dropPrice(a.price, rules[a.sku]?.min) })) },
    soon: stockoutSoon(rows, 5).slice(0, 10),
    table: rows.filter((s) => s.avail > 0 || rules[s.sku]).slice(0, 400).map((s) => ({ sku: s.sku, name: s.name, asin: s.asin, price: s.price, cost: costOf(ws, account.id, s.sku), min: rules[s.sku]?.min, max: rules[s.sku]?.max })),
    recent: recent.filter((a) => (a.proposal.kind === "price" || a.proposal.kind === "removal") && a.brand === account.name && Date.now() - new Date(a.appliedAt).getTime() < 7 * 86_400_000)
      .slice(0, 20).map((a) => ({ id: a.id, sku: a.proposal.target, kind: a.proposal.kind, from: a.proposal.current, to: a.proposal.proposed, at: a.appliedAt, status: a.status, why: a.proposal.reason })),
    line: resellerLine(ws.reseller, account.id),
  };
}
export type ResellerView = ReturnType<typeof resellerView>;

/**
 * The Amazon account whose API quota the free public sourcing check uses (a DataDoe sellerOrVendorId; competitive
 * summaries and fee estimates need a seller account). Praveen sets ROCCO_PUBLIC_SOURCING_ACCOUNT (Habit Nest US for
 * now). Unset → the free tool says "temporarily unavailable". US marketplace only (the account's own).
 */
export const publicSourcingAccount = () => process.env.ROCCO_PUBLIC_SOURCING_ACCOUNT?.trim() || null;
