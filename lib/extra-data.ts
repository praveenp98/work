import Papa from "papaparse";
import { exportCsv, findSource, splitBySeller, type Pull } from "./datadoe-sync";
import type { Store, Workspace } from "./store/types";
import { HEALTH_COLS, healthOf, newAlerts, healthText, type HealthView } from "./account-health";
import { PO_STATUS_COLS, REMIT_COLS, VENDOR_LISTING_COLS, deductions, poView, readiness, type Deduction, type PoView, type ReadinessItem } from "./vendor";
import { BA_COLS, brandDefense, type DefenseRow } from "./brand-defense";
import { currentGuard } from "./amazon/guard";

/**
 * On-demand DataDoe exports for the Health, Vendor and Brand defense pages (2 DataDoe AI tokens per export), cached on
 * the workspace for a day per account. Read-only. One account's rows only: every export is filtered to that account
 * id and the rows are split by seller_or_vendor_id again before use (no cross-account mixing).
 * Amazon data here is used to show this seller their own numbers. It is never used to train a model (docs/data-policy.md).
 */
export type ExtraKind = "health" | "vendor" | "defense";
export const EXTRA_TTL_H = 24;

const pull = (table: string, query: string, days: number, cols: readonly string[]): Pull => ({ kind: "inventory", table, query, days, shape: "latest_by_sku", cols: Object.fromEntries(cols.map((c) => [c, c])), optional: true });
export const PULLS = {
  health: pull("amazon_seller_performance", "account health", 7, HEALTH_COLS),
  poStatus: pull("amazon_vendor_purchase_orders_status", "vendor purchase orders status", 90, PO_STATUS_COLS),
  remit: pull("amazon_remittance_items", "remittance", 90, REMIT_COLS),
  vlist: pull("amazon_vendor_listings", "vendor listings", 1, VENDOR_LISTING_COLS),
  ba: pull("amazon_brand_analytics_search_terms_weekly", "brand analytics search terms", 21, BA_COLS),
};

export interface VendorData { po?: PoView; deductions?: { items: Deduction[]; total: number }; readiness?: { items: ReadinessItem[]; ready: number; total: number }; missing: string[] }
export interface ExtraEntry<T> { at: string; data?: T; error?: string }
export interface ExtraState {
  health?: ExtraEntry<HealthView>;
  vendor?: ExtraEntry<VendorData>;
  defense?: ExtraEntry<{ rows: DefenseRow[]; leak: number; terms: string[] }>;
}

const OFF: Record<string, string> = {
  amazon_seller_performance: "Account health isn't switched on in DataDoe for this account. Owner: DataDoe → the account → Data sources → turn on Seller Performance.",
  amazon_vendor_purchase_orders_status: "Purchase orders aren't in DataDoe yet for this Vendor Central account.",
  amazon_remittance_items: "Payments (remittance) aren't in DataDoe yet for this Vendor Central account.",
  amazon_vendor_listings: "Vendor listings aren't in DataDoe yet for this account.",
  amazon_brand_analytics_search_terms_weekly: "Brand Analytics isn't available: it needs Brand Registry, and the Brand Analytics report switched on in DataDoe.",
};

/** One table's rows for one account, or a plain-English reason it isn't there. */
export async function rowsFor(accountId: string, p: Pull, now = new Date()): Promise<{ rows: Record<string, unknown>[] } | { error: string }> {
  const src = await findSource(accountId, p).catch(() => null);
  if (!src) return { error: OFF[p.table] ?? "Not in DataDoe yet." };
  try {
    const csv = await exportCsv(accountId, src, p, now);
    const all = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data;
    return { rows: splitBySeller(all, [accountId]).get(accountId) ?? [] };
  } catch (e) {
    return { error: `DataDoe couldn't export it just now (${String(e).slice(0, 80)}). Try again later.` };
  }
}

const fresh = (at?: string, now = new Date()) => !!at && now.getTime() - new Date(at).getTime() < EXTRA_TTL_H * 3_600_000;

/** The account's brand names: the account name plus the brand terms set in strategy. */
export function brandTermsOf(ws: Pick<Workspace, "amazon" | "brands">, accountId: string): string[] {
  const a = ws.amazon?.accounts?.find((x) => x.id === accountId);
  return [...new Set([a?.name, ...(a ? ws.brands?.[a.name]?.brandTerms ?? [] : [])].filter((x): x is string => !!x && x.trim().length >= 3).map((x) => x.trim()))];
}

/** The account's own ASINs (profit table + FBA stock). */
export function ownAsinsOf(ws: Pick<Workspace, "amazon" | "reseller">, accountId: string): Set<string> {
  return new Set([...(ws.amazon?.products?.[accountId]?.items ?? []).map((p) => p.asin), ...(ws.reseller?.stock?.[accountId]?.rows ?? []).map((r) => r.asin)].filter(Boolean));
}

/**
 * Load (or reuse the day's) data for one page. Refuses an account that isn't this organisation's. Saves to ws.extra.
 * `fetchRows` is injectable for tests.
 */
export async function loadExtra(store: Store, ws: Workspace, accountId: string, kind: ExtraKind, o: { force?: boolean; now?: Date; fetchRows?: typeof rowsFor } = {}): Promise<ExtraState[ExtraKind] | { error: string }> {
  if (!ws.amazon?.accounts?.some((a) => a.id === accountId)) return { error: "That account isn't connected to this team." };
  const g = currentGuard();
  if (g && !g.accountIds.includes(accountId)) return { error: "That account isn't connected to this team." };
  const now = o.now ?? new Date();
  const cur = ws.extra?.[accountId]?.[kind];
  if (!o.force && cur && fresh(cur.at, now)) return cur;
  const get = o.fetchRows ?? rowsFor;
  let entry: ExtraEntry<unknown>;
  if (kind === "health") {
    const r = await get(accountId, PULLS.health, now);
    entry = "error" in r ? { at: now.toISOString(), error: r.error } : { at: now.toISOString(), data: healthOf(r.rows) };
  } else if (kind === "vendor") {
    const [po, rem, vl] = await Promise.all([get(accountId, PULLS.poStatus, now), get(accountId, PULLS.remit, now), get(accountId, PULLS.vlist, now)]);
    const missing = [po, rem, vl].flatMap((x) => ("error" in x ? [x.error] : []));
    entry = missing.length === 3 ? { at: now.toISOString(), error: missing[0] } : { at: now.toISOString(), data: { ...("rows" in po ? { po: poView(po.rows) } : {}), ...("rows" in rem ? { deductions: deductions(rem.rows) } : {}), ...("rows" in vl ? { readiness: readiness(vl.rows) } : {}), missing } satisfies VendorData };
  } else {
    const terms = brandTermsOf(ws, accountId);
    const r = await get(accountId, PULLS.ba, now);
    entry = "error" in r ? { at: now.toISOString(), error: r.error } : { at: now.toISOString(), data: { ...brandDefense(r.rows, ownAsinsOf(ws, accountId), terms), terms } };
  }
  const f = (await store.getWorkspaceById(ws.id)) ?? ws;
  f.extra = { ...(f.extra ?? {}), [accountId]: { ...(f.extra?.[accountId] ?? {}), [kind]: entry } };
  await store.saveWorkspace(f);
  ws.extra = f.extra;
  return entry as ExtraState[ExtraKind];
}

/** Daily account health check: new alerts since the last check are texted to the team. Returns the alerts sent. */
export async function checkHealth(store: Store, ws: Workspace, accountId: string, o: { now?: Date; fetchRows?: typeof rowsFor; notify?: (ws: Workspace, lines: string[]) => Promise<number> } = {}): Promise<number> {
  const prev = ws.extra?.[accountId]?.health?.data?.alerts;
  const r = await loadExtra(store, ws, accountId, "health", { force: true, now: o.now, fetchRows: o.fetchRows });
  if (!r || !("at" in r) || !r.data) return 0;
  const cur = (r as ExtraEntry<HealthView>).data?.alerts ?? [];
  // First check: only critical alerts are texted (the rest are on the page); after that, anything new.
  const add = prev ? newAlerts(prev, cur) : cur.filter((a) => a.level === "critical");
  if (!add.length || !o.notify) return 0;
  const name = ws.amazon?.accounts?.find((a) => a.id === accountId)?.name ?? "Your account";
  await o.notify(ws, [healthText(name, add)]);
  return add.length;
}
