import { teamUrl } from "./workspace";
import { asinDayRows, profitBySku, type ProductProfit } from "./profit";
import { ADS_COLS, SALES_COLS, dayStr, mergeDaily, needsBackfill, rollup, type Daily, type Day } from "./daily";
import { currencyOf, localize } from "./currency";
import { REPORT_HELP, type ReportKind } from "./analyze";
import { notifyTeam } from "./notify";
import { paywall } from "./paywall";
import { STOCK_COLS, parseStock, resellerLine } from "./reseller";
import type { Store, Workspace } from "./store/types";
import { buildBrief, runAnalysis } from "./workspace";
import { runAdDepth } from "./ad-depth";
import { PRO_PULLS, proDue, rankProducts, runPro, suggestAsins, type ProRows, type ProView } from "./pro-tactics";
import { baForRank, suggestionsFor } from "./rank-data";
import { parseAdjustments } from "./rules/placement";
import Papa from "papaparse";
import { keywordWatch, type KeywordWatch } from "./rules/keyword-watch";
import { accountIdsOf, doeHeaders, runAction, waitForAction } from "./datadoe";
import type { AplusState } from "./rules/log-feeds";
import { currentGuard } from "./amazon/guard";
import { assertAmazonOpen } from "./amazon/stops";
import { APLUS_EVERY_MS, aplusAsins, extrasDue, ingestLog, logExports, readAplus } from "./change-log";

/**
 * The daily pull (direct Amazon connection through DataDoe). For each connected account: export the DataDoe tables
 * Rocco reads (pinned by table name, verified on a real account Nov 22), rename their columns to Amazon's own report
 * headers, roll daily rows up where Rocco's readers expect a period total, run Rocco's engine, then text the team.
 * One export per report covers a whole group of accounts: 2 DataDoe AI Tokens per export at any size (docs/COSTS.md). Read-only.
 */
const BASE = (process.env.DATADOE_API_URL || "https://api.datadoe.com/api/v1").replace(/\/$/, "");
const H = (body?: unknown) => doeHeaders(!!body); // no content-type on bodiless calls: DataDoe rejects a JSON DELETE with no body

type Shape = "daily" | "sum_by_asin" | "latest_by_sku" | "sum_by_campaign" | "profit_by_asin" | "placement";
/** optional: a table the account may not have switched on (placements): missing table or no rows is not an error. */
export interface Pull { kind: ReportKind; table: string; query: string; days: number; shape: Shape; cols: Record<string, string>; optional?: boolean }

/** DataDoe column → Amazon report header, per table. Only these columns are exported. */
export const PULLS: Pull[] = [
  {
    kind: "sp_search_term", table: "amazon_ads_search_terms_by_campaign_by_date", query: "search term", days: 30, shape: "daily",
    cols: { date: "Date", ad_campaign_name: "Campaign Name", ad_group_name: "Ad Group Name", ad_targeting_text: "Targeting", ad_match_type: "Match Type", ad_search_term: "Customer Search Term", ad_impressions: "Impressions", ad_clicks: "Clicks", ad_spend: "Spend", ad_sales: "7 Day Total Sales", ad_orders: "7 Day Total Orders", ad_campaign_id: "Campaign Id", ad_group_id: "Ad Group Id", ad_keyword_id: "Keyword Id", ad_campaign_type: "_type" },
  },
  {
    kind: "sp_campaign", table: "amazon_ads_performance_by_campaign_by_date", query: "campaign", days: 30, shape: "sum_by_campaign",
    cols: { date: "_date", ad_campaign_name: "Campaign Name", ad_campaign_status: "Campaign Status", ad_campaign_budget_amount: "Budget", ad_impressions: "Impressions", ad_clicks: "Clicks", ad_spend: "Spend", ad_sales: "7 Day Total Sales", ad_orders: "7 Day Total Orders", ad_campaign_id: "Campaign Id", ad_campaign_type: "_type",
      // Ad depth (Dec 5): the budget a budget rule raised it to that day, and the rule Amazon says applied (budget pacer / schedule jobs).
      ad_campaign_rule_based_budget_amount: "_rb", ad_campaign_applicable_budget_rule_id: "_rule" },
  },
  {
    // Placement Boost (Dec 5): Sponsored Products performance per placement per day (DataDoe "Ad Placement Performance",
    // refreshed 2am marketplace time). Joined with each campaign's current placement adjustments before the engine reads it.
    kind: "sp_placement", table: "amazon_ads_placement_by_campaign_by_date", query: "placement", days: 30, shape: "placement", optional: true,
    cols: { date: "_date", ad_campaign_name: "Campaign Name", ad_campaign_id: "Campaign Id", ad_placement_classification: "Placement", ad_clicks: "Clicks", ad_spend: "Spend", ad_sales: "7 Day Total Sales", ad_orders: "7 Day Total Orders", ad_campaign_type: "_type", ad_campaign_site: "_site" },
  },
  {
    // Nov 22, 2026: DataDoe retired amazon_sales_and_traffic_with_cogs. The profit table carries the same Sales &
    // Traffic columns (per child ASIN, repeated on each SKU row) plus profit per SKU (fees, COGS, ad spend netted).
    kind: "business_report", table: "amazon_profit_by_sku_and_date", query: "sku profit", days: 30, shape: "profit_by_asin",
    cols: { date: "_d", child_asin: "(Child) ASIN", sku: "_sku", product_name: "Title", total_sessions: "Sessions - Total", total_page_views: "Page Views - Total", units_ordered: "Units Ordered", ordered_product_sales: "Ordered Product Sales", avg_buybox_percentage: "Featured Offer (Buy Box) Percentage", profit: "_p", total_sales: "_ts", total_units_sold: "_tu", total_fees: "_f", cogs_total: "_c", ad_spend: "_a", refund_cost: "_r", cogs_present: "_cp" },
  },
  {
    kind: "inventory", table: "amazon_fba_inventory_health", query: "fba stock", days: 3, shape: "latest_by_sku",
    // + the aged-stock, price and seller-id columns the reseller features read (lib/reseller.ts STOCK_COLS): same export, no extra tokens.
    cols: { date: "_date", sku: "SKU", child_asin: "ASIN", product_name: "Product Name", available: "Available", units_shipped_t30: "Units Sold Last 30 Days", days_of_supply: "Days of Supply", inbound_quantity: "Inbound Quantity", ...STOCK_COLS },
  },
];

/** Two small extra exports for the daily numbers (date-range view). Failures never block the morning jobs. */
const DAILY: { pull: Pull; cols: Record<string, keyof Day> }[] = [
  { pull: { kind: "business_report", table: "amazon_profit_by_date", query: "profit by date", days: 35, shape: "daily", cols: { date: "_d", ordered_product_sales: "_s", units_ordered: "_u", total_sessions: "_se", total_page_views: "_pv", profit: "_p", cogs_present: "_cp" } }, cols: SALES_COLS },
  { pull: { kind: "sp_campaign", table: "amazon_ads_performance_by_campaign_by_date", query: "campaign", days: 35, shape: "daily", cols: { date: "_d", ad_spend: "_as", ad_sales: "_asa", ad_orders: "_ao", ad_clicks: "_ac", ad_impressions: "_ai" } }, cols: ADS_COLS },
];

/**
 * Ad depth (Dec 5), both optional and only for accounts with Ads: each campaign's current placement adjustments
 * (Ads (raw), a snapshot table, exported only when placement rows came in) and hour-of-day performance (Amazon Marketing
 * Stream; only exists once AMS Traffic + Conversion are switched on in DataDoe). 2 DataDoe tokens per export.
 */
const ADJUSTMENTS: Pull = { kind: "sp_placement", table: "amazon_ads_campaigns_raw", query: "campaigns raw", days: 1, shape: "daily", optional: true, cols: { ad_campaign_id: "_id", ad_campaign_type: "_type", ad_campaign_optimization_placement_bid_adjustments: "_adj" } };
const HOURLY: Pull = { kind: "sp_campaign", table: "amazon_ads_performance_by_campaign_by_hour", query: "campaign by hour", days: 28, shape: "daily", optional: true, cols: { ad_campaign_id: "_id", ad_campaign_type: "_type", date: "_d", local_hour: "_h", weekday: "_w", ad_spend: "_s", ad_clicks: "_c", ad_click_attributed_sales: "_sa", ad_click_attributed_conversions: "_o" } };

interface Source { id: string; name: string; tableName?: string; requiresDatePeriod: boolean; initialLoadProgress?: number | null; /** false = switched off in DataDoe Settings → Data (exports fail). */ enabled?: boolean }

async function j<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await ddFetch(`${BASE}${path}`, init);
  if (!res.ok) throw new Error(`DataDoe ${res.status}: ${(await res.text().catch(() => "")).slice(0, 240)}`);
  return (await res.json()) as T;
}

/**
 * fetch with DataDoe's rate limit in mind (3 requests/second per organization → 429 + Retry-After): waits and retries
 * with growing, jittered delays, so 100 accounts pulling at once slow down instead of failing.
 */
export async function ddFetch(url: string, init: RequestInit = {}, tries = 6): Promise<Response> {
  // Global stop (lib/amazon/stops.ts): exports for a stopped organisation or account never start.
  await assertAmazonOpen({ workspaceId: currentGuard()?.workspaceId, accountIds: accountIdsOf(url, init.body) });
  for (let i = 0; ; i++) {
    const res = await fetch(url, { ...init, headers: { ...H(init.body), ...(init.headers ?? {}) }, cache: "no-store", redirect: "follow" });
    if (res.status !== 429 || i >= tries - 1) return res;
    const wait = Number(res.headers.get("retry-after") ?? 1) * 1000 + i * 700 + Math.random() * 600;
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** The pinned table for this pull (DataDoe's "recommended" match is often a profit table, not what Rocco reads). */
export async function findSource(accountId: string, p: Pull): Promise<Source | null> {
  const d = await j<{ sources?: Source[]; recommendedSources?: Source[] }>(`/exports/sources?query=${encodeURIComponent(p.query)}&sellerOrVendorIds=${accountId}`);
  return [...(d.recommendedSources ?? []), ...(d.sources ?? [])].find((s) => s.tableName === p.table) ?? null;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Every export also carries the account column, so one file can cover many accounts. */
const SELLER = "seller_or_vendor_id";
const columnsOf = (p: Pull) => [...new Set([...Object.keys(p.cols), SELLER])];

/**
 * One CSV export of just the columns Rocco needs, for one or many accounts (2 DataDoe AI tokens per export, at any
 * size), then wait for it (≤ ~3 min) and download it.
 */
export async function exportCsv(accountIds: string | string[], src: Source, p: Pull, now = new Date(), range?: { from: string; to: string }): Promise<string> {
  const ids = Array.isArray(accountIds) ? accountIds : [accountIds];
  const body: Record<string, unknown> = {
    sellerOrVendorIds: ids, sourceId: src.id, columns: columnsOf(p), outputType: "CSV", sendToAllOrganizationMembers: false,
    // Only date-based tables take a period (snapshot tables like ads raw don't).
    ...(src.requiresDatePeriod === false ? {} : range ?? { from: day(new Date(now.getTime() - Math.max(p.days, 1) * 86_400_000)), to: day(new Date(now.getTime() - 86_400_000)) }),
  };
  const ex = await j<{ id: string }>("/exports", { method: "POST", body: JSON.stringify(body) });
  for (let i = 0; i < 36; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 2000 : 5000));
    const s = await j<{ status: string; failureReason?: unknown }>(`/exports/${ex.id}`);
    if (/FAIL|ERROR|EXPIRED/i.test(s.status)) throw new Error(`export ${s.status}: ${JSON.stringify(s.failureReason ?? "").slice(0, 160)}`);
    if (/COMPLET|DONE|READY|SUCCE/i.test(s.status)) {
      const raw = await ddFetch(`${BASE}/exports/${ex.id}/raw`);
      if (raw.status === 202) continue;
      if (!raw.ok) throw new Error(`download ${raw.status}`);
      return await raw.text();
    }
  }
  throw new Error("export took too long");
}

/** Rows of a multi-account export, per account. */
export function splitBySeller(rows: Record<string, unknown>[], ids: string[]): Map<string, Record<string, unknown>[]> {
  const out = new Map(ids.map((id) => [id, [] as Record<string, unknown>[]]));
  for (const r of rows) {
    const id = String(r[SELLER] ?? (ids.length === 1 ? ids[0] : ""));
    out.get(id)?.push(r);
  }
  return out;
}

/** Old per-account recurring exports (before Nov 22): each run spent tokens daily. Removed on the next pull. */
export async function deleteSchedule(id: string): Promise<boolean> {
  const res = await ddFetch(`${BASE}/exports/schedules/${encodeURIComponent(id)}`, { method: "DELETE" });
  return res.ok || res.status === 404;
}

const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[$,%\s]/g, "")); return Number.isFinite(n) ? n : 0; };

export type Adjustments = Partial<Record<"top" | "product" | "rest", number>>;

/** Export rows → an Amazon-shaped table Rocco's readers recognise. */
export function toAmazonTable(rows: Record<string, unknown>[], p: Pull, ctx: { adjustments?: Map<string, Adjustments>; from?: string; to?: string } = {}): unknown[][] {
  // Sponsored Products only for the ads reports (Rocco's ad rules are SP rules).
  const sp = rows.filter((r) => !("ad_campaign_type" in r) || !r.ad_campaign_type || /PRODUCT/i.test(String(r.ad_campaign_type)));
  const out = Object.entries(p.cols).filter(([, h]) => !h.startsWith("_"));
  if (p.shape === "daily") return [out.map(([, h]) => h), ...sp.map((r) => out.map(([c]) => r[c] ?? ""))];

  if (p.shape === "placement") {
    // Amazon Business rows are a split of the same traffic: left out so nothing is counted twice. The report period
    // (Start/End Date) gives the $ estimate its days; the current adjustments (blank = unknown) make a change one tap.
    const ok = sp.filter((r) => !/AMAZON_BUSINESS/i.test(String(r.ad_campaign_site ?? "")));
    const dates = ok.map((r) => String(r.date ?? "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    const from = ctx.from ?? dates[0] ?? "", to = ctx.to ?? dates.at(-1) ?? "";
    const head = ["Start Date", "End Date", ...out.map(([, h]) => h), "Top of Search Adjustment (%)", "Product Pages Adjustment (%)", "Rest of Search Adjustment (%)"];
    return [head, ...ok.map((r) => {
      const a = ctx.adjustments?.get(String(r.ad_campaign_id ?? ""));
      return [from, to, ...out.map(([c]) => r[c] ?? ""), a?.top ?? "", a?.product ?? "", a?.rest ?? ""];
    })];
  }

  if (p.shape === "profit_by_asin") {
    // Sales & Traffic columns repeat on every SKU row of an ASIN and date: one row per ASIN and date first, then sum.
    const days = asinDayRows(sp, ["total_sessions", "total_page_views", "units_ordered", "ordered_product_sales", "avg_buybox_percentage"]);
    const by = new Map<string, Record<string, number | string>>();
    for (const r of days) {
      const k = String(r.child_asin);
      const a = by.get(k) ?? { child_asin: k, product_name: String(r.product_name ?? ""), total_sessions: 0, total_page_views: 0, units_ordered: 0, ordered_product_sales: 0, _bb: 0 };
      const pv = num(r.total_page_views);
      a.total_sessions = (a.total_sessions as number) + num(r.total_sessions);
      a.total_page_views = (a.total_page_views as number) + pv;
      a.units_ordered = (a.units_ordered as number) + num(r.units_ordered);
      a.ordered_product_sales = (a.ordered_product_sales as number) + num(r.ordered_product_sales);
      a._bb = (a._bb as number) + num(r.avg_buybox_percentage) * pv;
      by.set(k, a);
    }
    const rowsOut = [...by.values()].map((a) => ({ ...a, avg_buybox_percentage: (a.total_page_views as number) > 0 ? `${((a._bb as number) / (a.total_page_views as number)).toFixed(1)}%` : "" }));
    return [out.map(([, h]) => h), ...rowsOut.map((r) => out.map(([c]) => (r as Record<string, unknown>)[c] ?? ""))];
  }

  if (p.shape === "sum_by_asin") {
    const by = new Map<string, Record<string, number | string>>();
    for (const r of sp) {
      const k = String(r.child_asin ?? "");
      if (!k) continue;
      const a = by.get(k) ?? { child_asin: k, product_name: String(r.product_name ?? ""), session: 0, page_views: 0, total_units: 0, total_sales: 0, _bb: 0 };
      const pv = num(r.page_views);
      a.session = (a.session as number) + num(r.session);
      a.page_views = (a.page_views as number) + pv;
      a.total_units = (a.total_units as number) + num(r.total_units);
      a.total_sales = (a.total_sales as number) + num(r.total_sales);
      a._bb = (a._bb as number) + num(r.buybox_percentage) * pv; // page-view-weighted Buy Box %
      by.set(k, a);
    }
    const rowsOut = [...by.values()].map((a) => ({ ...a, buybox_percentage: (a.page_views as number) > 0 ? `${((a._bb as number) / (a.page_views as number)).toFixed(1)}%` : "" }));
    return [out.map(([, h]) => h), ...rowsOut.map((r) => out.map(([c]) => (r as Record<string, unknown>)[c] ?? ""))];
  }

  if (p.shape === "sum_by_campaign") {
    const by = new Map<string, Record<string, unknown>>();
    let first = "", last = "";
    for (const r of sp) {
      const k = String(r.ad_campaign_id ?? r.ad_campaign_name ?? "");
      if (!k) continue;
      const d = String(r.date ?? "");
      if (d && (!first || d < first)) first = d;
      if (d && d > last) last = d;
      const a = by.get(k) ?? { ...r, ad_impressions: 0, ad_clicks: 0, ad_spend: 0, ad_sales: 0, ad_orders: 0, _d: "" };
      for (const f of ["ad_impressions", "ad_clicks", "ad_spend", "ad_sales", "ad_orders"]) a[f] = num(a[f]) + num(r[f]);
      if (d >= String(a._d)) { a._d = d; a.ad_campaign_budget_amount = r.ad_campaign_budget_amount; a.ad_campaign_status = r.ad_campaign_status; a.ad_campaign_name = r.ad_campaign_name; }
      by.set(k, a);
    }
    const head = ["Start Date", "End Date", ...out.map(([, h]) => h)];
    return [head, ...[...by.values()].map((r) => [first, last, ...out.map(([c]) => r[c] ?? "")])];
  }

  // latest_by_sku: newest snapshot per SKU
  const latest = new Map<string, Record<string, unknown>>();
  for (const r of sp) {
    const k = String(r.sku ?? r.child_asin ?? "");
    if (!k) continue;
    const prev = latest.get(k);
    if (!prev || String(r.date ?? "") > String(prev.date ?? "")) latest.set(k, r);
  }
  return [out.map(([, h]) => h), ...[...latest.values()].map((r) => out.map(([c]) => r[c] ?? ""))];
}

export interface SyncResult { account: string; kinds: string[]; errors: string[] }
export interface Job { wsId: string; id: string; name: string; /** false = Amazon Ads not connected: skip ad tables for it. */ ads?: boolean }

const isAds = (p: Pull) => p.kind.startsWith("sp_");
/** DataDoe refuses a multi-account ads export when any account in it has no Ads connection. */
export const needsAdsEverywhere = (msg: string) => /requires an Amazon Ads connection/i.test(msg);

/**
 * Pull a group of accounts (any Rocco teams) together: one export per report for the whole group, split by account,
 * then each account's reports go through Rocco's engine and its result is saved on its team. 100 accounts in groups
 * of 10 = 40 exports a day (~2,400 tokens/month) instead of 400.
 */
export async function syncGroup(store: Store, jobs: Job[], now = new Date()): Promise<Map<string, SyncResult>> {
  const ids = [...new Set(jobs.map((x) => x.id))];
  const res = new Map<string, SyncResult>(jobs.map((x) => [x.id, { account: x.name, kinds: [], errors: [] }]));
  if (!ids.length) return res;
  const noAds = new Set(jobs.filter((x) => x.ads === false).map((x) => x.id));
  const msg = (e: unknown) => (e instanceof Error ? e.message.slice(0, 160) : "failed");
  const rowsOf = (csv: string) => Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data;
  const files = await Promise.all(PULLS.map(async (p) => {
    // Ad tables only for accounts with Amazon Ads: one account without it makes DataDoe refuse the whole export.
    const these = isAds(p) ? ids.filter((id) => !noAds.has(id)) : ids;
    const skipped = new Map(ids.filter((id) => !these.includes(id)).map((id) => [id, "Amazon Ads not connected"]));
    if (!these.length) return { p, by: new Map<string, Record<string, unknown>[]>(), errs: skipped };
    try {
      const src = await findSource(these[0], p);
      if (!src) return p.optional ? { p, by: new Map<string, Record<string, unknown>[]>(), errs: skipped } : { p, error: "table not available yet" };
      try {
        return { p, by: splitBySeller(rowsOf(await exportCsv(these, src, p, now)), these), progress: src.initialLoadProgress, errs: skipped };
      } catch (e) {
        if (!(isAds(p) && these.length > 1 && needsAdsEverywhere(msg(e)))) throw e;
        // Ads flag was stale: export each account on its own so the ones with Ads still get their data.
        const by = new Map<string, Record<string, unknown>[]>();
        const errs = new Map(skipped);
        for (const id of these) {
          try { by.set(id, splitBySeller(rowsOf(await exportCsv([id], src, p, now)), [id]).get(id) ?? []); }
          catch (e2) { errs.set(id, needsAdsEverywhere(msg(e2)) ? "Amazon Ads not connected" : msg(e2)); }
        }
        return { p, by, progress: src.initialLoadProgress, errs };
      }
    } catch (e) {
      return { p, error: msg(e) };
    }
  }));
  // Daily numbers: 35 days normally, 180 the first time (backfill), for the date-range view.
  const back = await Promise.all(jobs.map(async (x) => needsBackfill((await store.getWorkspaceById(x.wsId))?.amazon?.daily?.[x.id])));
  const range = { from: dayStr(new Date(now.getTime() - (back.some(Boolean) ? 180 : 35) * 86_400_000)), to: dayStr(new Date(now.getTime() - 86_400_000)) };
  const daily = new Map<string, Daily>();
  await Promise.all(DAILY.map(async ({ pull, cols }) => {
    const these = isAds(pull) ? ids.filter((id) => !noAds.has(id)) : ids;
    if (!these.length) return;
    try {
      const src = await findSource(these[0], pull);
      if (!src) return;
      const one = async (group: string[]) => {
        const by = splitBySeller(rowsOf(await exportCsv(group, src, pull, now, range)), group);
        for (const [id, rows] of by) daily.set(id, mergeDaily(daily.get(id), rollup(rows, cols)));
      };
      try { await one(these); }
      catch (e) { if (isAds(pull) && these.length > 1 && needsAdsEverywhere(msg(e))) { for (const id of these) await one([id]).catch(() => undefined); } else throw e; }
    } catch (e) { console.warn(`[sync] daily ${pull.kind}: ${msg(e)}`); }
  }));

  // Optional ad-depth exports (see ADJUSTMENTS / HOURLY). Failures are logged, never block the morning jobs.
  const adIds = ids.filter((id) => !noAds.has(id));
  const optionalExport = async (pull: Pull, group: string[], range?: { from: string; to: string }) => {
    const out = new Map<string, Record<string, unknown>[]>();
    if (!group.length) return out;
    try {
      const src = await findSource(group[0], pull);
      if (!src || src.enabled === false) return out; // not there, or switched off in DataDoe: skip quietly
      try { return splitBySeller(rowsOf(await exportCsv(group, src, pull, now, range)), group); }
      catch (e) {
        if (!(group.length > 1 && needsAdsEverywhere(msg(e)))) throw e;
        for (const id of group) { try { out.set(id, splitBySeller(rowsOf(await exportCsv([id], src, pull, now, range)), [id]).get(id) ?? []); } catch { /* this account has no Ads */ } }
      }
    } catch (e) { console.warn(`[sync] ${pull.table}: ${msg(e)}`); }
    return out;
  };
  const placementFile = files.find((f) => f.p.shape === "placement");
  const withPlacements = placementFile && !("error" in placementFile) ? adIds.filter((id) => (placementFile.by.get(id) ?? []).length) : [];
  const placementRange = { from: dayStr(new Date(now.getTime() - (placementFile?.p.days ?? 30) * 86_400_000)), to: dayStr(new Date(now.getTime() - 86_400_000)) };
  const [rawAdj, hourly] = await Promise.all([optionalExport(ADJUSTMENTS, withPlacements), optionalExport(HOURLY, adIds)]);
  const adjustments = new Map<string, Map<string, Adjustments>>();
  for (const [id, rows] of rawAdj) {
    const m = new Map<string, Adjustments>();
    for (const r of rows) { const a = parseAdjustments(r.ad_campaign_optimization_placement_bid_adjustments); if (a && r.ad_campaign_id) m.set(String(r.ad_campaign_id), a); }
    adjustments.set(id, m);
  }
  const depth = new Map<string, { at: string; view: import("./rules/daypart").DaypartView }>();
  // Pro tactics (lib/pro-tactics.ts): once a week per account with Ads, 5 small exports for the whole group.
  const wsOf = new Map(await Promise.all(jobs.map(async (j) => [j.id, await store.getWorkspaceById(j.wsId).catch(() => null)] as const)));
  const proIds = adIds.filter((id) => proDue(wsOf.get(id), id, now));
  const proRows = new Map<string, ProRows>(proIds.map((id) => [id, {}]));
  if (proIds.length) {
    const got = await Promise.all((Object.keys(PRO_PULLS) as (keyof typeof PRO_PULLS)[]).map(async (k) => [k, await optionalExport(PRO_PULLS[k], proIds)] as const));
    for (const [k, by] of got) for (const [id, rows] of by) proRows.get(id)![k] = rows;
  }
  const pro = new Map<string, ProView>();
  // Rocco Logs (lib/change-log.ts): Amazon's ads change history + the listing snapshot, two read-only exports per group.
  const logData = await logExports(optionalExport, { adIds, ids, firstTime: (id) => !wsOf.get(id)?.amazon?.logSync?.[id]?.historyFrom, extrasDue: (id) => extrasDue(wsOf.get(id)?.amazon?.logSync?.[id]?.extraAt, now), now })
    .catch((e) => { console.warn(`[sync] log: ${msg(e)}`); return null; });
  const logSync = new Map<string, NonNullable<NonNullable<Workspace["amazon"]>["logSync"]>[string]>();

  const products = new Map<string, ProductProfit[]>();
  const stock = new Map<string, ReturnType<typeof parseStock>>();
  for (const job of jobs) {
    const r = res.get(job.id)!;
    const ws = await store.getWorkspaceById(job.wsId);
    if (!ws) { r.errors.push("team not found"); continue; }
    for (const f of files) {
      if ("error" in f) { if (!f.p.optional) r.errors.push(`${f.p.kind}: ${f.error}`); continue; }
      const err = f.errs?.get(job.id);
      if (err) { if (!f.p.optional) r.errors.push(`${f.p.kind}: ${err}`); continue; }
      const rows = f.by.get(job.id) ?? [];
      if (!rows.length && f.p.optional) continue;
      if (!rows.length) { r.errors.push(`${f.p.kind}: no rows yet${f.progress != null && f.progress < 100 ? ` (history ${f.progress}% loaded)` : ""}`); continue; }
      if (f.p.shape === "profit_by_asin") products.set(job.id, profitBySku(rows).slice(0, 60));
      if (f.p.table === "amazon_fba_inventory_health") stock.set(job.id, parseStock(rows));
      const ctx = f.p.shape === "placement" ? { adjustments: adjustments.get(job.id), ...placementRange } : {};
      try { await runAnalysis(store, ws, job.name, toAmazonTable(rows, f.p, ctx)); r.kinds.push(f.p.kind); }
      catch (e) { r.errors.push(`${f.p.kind}: ${e instanceof Error ? e.message.slice(0, 160) : "failed"}`); }
    }
    // Ad depth: budget pacer + day-of-week / day-and-hour schedule, from the campaign rows already exported.
    const campRows = files.find((f) => f.p.kind === "sp_campaign" && !("error" in f));
    const cr = campRows && !("error" in campRows) ? campRows.by.get(job.id) ?? [] : [];
    if (cr.length && job.ads !== false) {
      try { const d = await runAdDepth(store, ws, job.name, { campaignRows: cr, hourly: hourly.get(job.id), daily: daily.get(job.id) ? mergeDaily(ws.amazon?.daily?.[job.id], daily.get(job.id)!) : ws.amazon?.daily?.[job.id], now }); if (d) depth.set(job.id, { at: d.at, view: d.view }); }
      catch (e) { console.warn(`[sync] ad depth ${job.id}: ${msg(e)}`); }
    }
    const pr = proRows.get(job.id);
    if (pr && pr.targeting?.length) {
      const items = products.get(job.id) ?? ws.amazon?.products?.[job.id]?.items ?? [];
      // Searches to rank for (lib/rank-data.ts): Brand Analytics + Amazon's suggested keywords. Missing data = no job.
      let suggested: Awaited<ReturnType<typeof suggestionsFor>> | undefined;
      try { pr.ba = await baForRank(job.id, rankProducts(items), now); } catch (e) { console.warn(`[sync] brand analytics ${job.id}: ${msg(e)}`); }
      try { suggested = await suggestionsFor(job.id, suggestAsins(pr, items), now); } catch (e) { console.warn(`[sync] suggested keywords ${job.id}: ${msg(e)}`); }
      try { pro.set(job.id, await runPro(store, ws, job.name, pr, items, now, suggested)); }
      catch (e) { console.warn(`[sync] pro tactics ${job.id}: ${msg(e)}`); }
    }
    if (logData) {
      const before = ws.amazon?.logSync?.[job.id];
      try {
        const names = new Map(cr.filter((x) => x.ad_campaign_id).map((x) => [String(x.ad_campaign_id), String(x.ad_campaign_name ?? "")] as const));
        const extras = logData.extras.get(job.id);
        // Weekly A+ read (one read Action, 0.5 DataDoe AI tokens): never breaks the sync.
        let aplus: { prev?: AplusState; next: AplusState; asins: string[] } | undefined;
        if (!before?.aplus || now.getTime() - Date.parse(before.aplus.at) >= APLUS_EVERY_MS) {
          const asins = aplusAsins(logData.listings.get(job.id));
          const read = await readAplus(job.id, asins, now, { run: runAction, wait: waitForAction }).catch((e) => { console.warn(`[sync] log A+ ${job.id}: ${msg(e)}`); return null; });
          // Keep last week's keys for ASINs not read this time; the ones read take this week's answer.
          const kept = Object.fromEntries(Object.entries(before?.aplus?.keys ?? {}).filter(([a]) => !asins.includes(a)));
          if (read) aplus = { prev: before?.aplus, next: { at: read.at, keys: { ...kept, ...read.keys } }, asins };
        }
        const got = await ingestLog(store, job.wsId, job.id, { history: logData.history.get(job.id), listings: logData.listings.get(job.id), names, extras, aplus }, now);
        logSync.set(job.id, {
          ...(before ?? {}), at: now.toISOString(), historyFrom: logData.history.has(job.id) ? (before?.historyFrom && before.historyFrom < logData.historyFrom ? before.historyFrom : logData.historyFrom) : before?.historyFrom, history: got.history, listings: got.listings, errors: undefined,
          ...(extras ? { extraAt: now.toISOString(), settings: got.settings, promos: got.promos, branded: got.branded } : {}),
          ...(aplus ? { aplus: aplus.next, aplusChanges: got.aplus } : {}),
        });
      } catch (e) { logSync.set(job.id, { ...(before ?? {}), at: now.toISOString(), historyFrom: before?.historyFrom, errors: [msg(e)] }); }
    }
    // Save the result; retire this account's old per-account recurring exports.
    const fresh = (await store.getWorkspaceById(job.wsId)) ?? ws;
    const old = Object.values(fresh.amazon?.schedules?.[job.id] ?? {});
    const gone = await Promise.all(old.map((sid) => deleteSchedule(sid).catch(() => false)));
    const schedules = { ...(fresh.amazon?.schedules ?? {}) };
    if (gone.every(Boolean)) delete schedules[job.id];
    const syncs = { ...(fresh.amazon?.syncs ?? {}), [job.id]: { at: now.toISOString(), kinds: r.kinds, errors: r.errors } };
    const all = Object.values(syncs);
    const days = daily.get(job.id);
    const dailyAll = days && Object.keys(days).length ? { ...(fresh.amazon?.daily ?? {}), [job.id]: mergeDaily(fresh.amazon?.daily?.[job.id], days) } : fresh.amazon?.daily;
    const prods = products.get(job.id);
    const productsAll = prods?.length ? { ...(fresh.amazon?.products ?? {}), [job.id]: { at: now.toISOString(), items: prods } } : fresh.amazon?.products;
    const st = stock.get(job.id);
    if (st?.rows.length) fresh.reseller = { ...(fresh.reseller ?? {}), stock: { ...(fresh.reseller?.stock ?? {}), [job.id]: { at: now.toISOString(), sellerId: st.sellerId ?? fresh.reseller?.stock?.[job.id]?.sellerId, rows: st.rows } } };
    const dv = depth.get(job.id);
    const depthAll = dv ? { ...(fresh.amazon?.depth ?? {}), [job.id]: dv } : fresh.amazon?.depth;
    const pv = pro.get(job.id);
    const proAll = pv ? { ...(fresh.amazon?.pro ?? {}), [job.id]: pv } : fresh.amazon?.pro;
    const ls = logSync.get(job.id);
    const logAll = ls ? { ...(fresh.amazon?.logSync ?? {}), [job.id]: ls } : fresh.amazon?.logSync;
    fresh.amazon = { ...(fresh.amazon ?? { accounts: [] }), schedules, syncs, ...(dailyAll ? { daily: dailyAll } : {}), ...(productsAll ? { products: productsAll } : {}), ...(depthAll ? { depth: depthAll } : {}), ...(proAll ? { pro: proAll } : {}), ...(logAll ? { logSync: logAll } : {}), lastSync: { at: now.toISOString(), kinds: [...new Set(all.flatMap((x) => x.kinds))], errors: all.flatMap((x) => x.errors) } };
    await store.saveWorkspace(fresh);
  }
  return res;
}

/** Pull one account now (Check now, first pull after connecting): a group of one. */
export async function pullAndSave(store: Store, wsId: string, account: { id: string; name: string }, now = new Date()): Promise<SyncResult | null> {
  if (!(await store.getWorkspaceById(wsId))) return null;
  return (await syncGroup(store, [{ wsId, id: account.id, name: account.name }], now)).get(account.id) ?? null;
}

/** After a pull: the morning text with the top fixes (+ the offer for teams without a plan). */
export async function tellTeam(store: Store, ws: Workspace, r: SyncResult, now = new Date(), auto: string | null = null): Promise<void> {
  if (!r.kinds.length) return;
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  // The team's reminder settings (dashboard card): off, weekly on their day, or every morning.
  const rem = fresh.reminders;
  if (rem?.cadence === "off") return;
  if (rem?.cadence === "weekly" && now.getUTCDay() !== (rem.weekday ?? 1)) return;
  const b = await buildBrief(store, fresh, now);
  const open = [...(b.perBrand.find((x) => x.brand === r.account)?.open ?? [])].sort((a, c) => c.valueMonthly - a.valueMonthly).slice(0, 3);
  const plan = fresh.manager?.[r.account];
  const live = new Set(open.length ? (b.perBrand.find((x) => x.brand === r.account)?.open ?? []).map((p) => p.code) : []);
  const picks = (plan?.picks ?? []).filter((p) => p.codes.every((c) => live.has(c))).slice(0, 3);
  const all = b.perBrand.find((x) => x.brand === r.account)?.open ?? [];
  // Reseller line (lib/reseller.ts): "3 Buy Boxes lost · 2 SKUs out in 5 days · 40 units aging into fees", only when there's something.
  const acctId = fresh.amazon?.accounts?.find((a) => a.name === r.account)?.id;
  const rl = acctId ? resellerLine(fresh.reseller, acctId, now) : null;
  if (!all.length) { // no ad work today: the autopilot note and the reseller line, if any
    const L0 = [auto, rl && `${rl}. Details: ${teamUrl(ws)}`].filter(Boolean);
    if (L0.length) await notifyTeam(store, fresh, [`${rl ? "☀️ " : ""}${r.account}: ${L0.join("\n")}`]).catch(() => 0);
    return;
  }
  const codes = picks.length ? picks.flatMap((p) => p.codes) : open.map((o) => o.code);
  const total = Math.round(all.reduce((t, p) => t + p.valueMonthly, 0)).toLocaleString("en-US");
  const TITLE: Record<string, string> = { negative: "Block searches wasting money", harvest: "New exact campaign from proven searches", bid: "Fix bids", budget: "Raise budgets on winners", placement: "Tune placements", pacing: "Keep winners running all day", daypart: "Budget boost on your best days", ads_down: "Ease ads on low stock", structure: "Clean up campaigns" };
  const heads = picks.length ? picks.map((p) => ({ codes: p.codes, title: p.title })) : open.map((o) => ({ codes: [o.code], title: `${TITLE[o.kind] ?? "Fix"}: ${o.target.slice(0, 40)}` }));
  const style = rem?.style ?? (rem?.approveByText ? "approve" : "nudge");
  const head = `☀️ ${r.account}: ${all.length} job${all.length === 1 ? "" : "s"} today, worth ~$${total}/mo.`;
  let L: string[];
  if (style === "approve" && rem?.approveByText && codes.length) {
    L = [head, ...heads.map((h) => `• ${h.codes.join("+")}: ${h.title}`), `Reply 1 to approve ${codes.length === 1 ? "it" : `all ${codes.length}`} and I'll make ${codes.length === 1 ? "it" : "them"} in Amazon (or YES ${codes[0]} to pick). All of today's work: ${teamUrl(ws)}`];
    fresh.textOffer = { brand: r.account, codes, at: now.toISOString() };
    await store.saveWorkspace(fresh);
  } else if (style === "top3") {
    L = [head, ...heads.slice(0, 3).map((h) => `• ${h.title}`), `Review and approve: ${teamUrl(ws)}`];
  } else {
    // Default: one line to bring them to the site, where they see and understand every fix before approving.
    L = [`${head} Biggest: ${(heads[0]?.title ?? "today's top fix").replace(/\.$/, "")}. Review (2 min): ${teamUrl(ws)}`];
  }
  const offer = paywall(fresh, b, "found", { now });
  if (offer) await store.saveWorkspace(fresh);
  const cur = currencyOf(ws.amazon?.accounts?.find((a) => a.name === r.account)?.country);
  if (auto) L.splice(1, 0, auto);
  if (rl) L.splice(1, 0, `📦 ${rl}`);
  await notifyTeam(store, fresh, [localize(L.join("\n"), cur), ...(offer ? [offer.text, offer.url] : [])]).catch(() => 0);
}

/**
 * "Check my keywords now" (Dec 17): Keyword watch for one account without waiting for the weekly pro run. Two read-only
 * exports (keyword targeting by day, SQP by week); a table that's off just comes back empty. Saved in
 * ws.amazon.keywordWatch[account]. Changes nothing in Amazon.
 */
export async function keywordWatchNow(store: Store, wsId: string, accountId: string, now = new Date()): Promise<{ at: string; view: KeywordWatch; errors: string[] }> {
  const rows: { targeting?: Record<string, unknown>[]; sqp?: Record<string, unknown>[] } = {};
  const errors: string[] = [];
  await Promise.all((["targeting", "sqp"] as const).map(async (k) => {
    try {
      const src = await findSource(accountId, PRO_PULLS[k]);
      if (!src) return;
      const csv = await exportCsv([accountId], src, PRO_PULLS[k], now);
      rows[k] = splitBySeller(Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data, [accountId]).get(accountId) ?? [];
    } catch (e) { errors.push(`${k}: ${e instanceof Error ? e.message.slice(0, 160) : "failed"}`); }
  }));
  const out = { at: now.toISOString(), view: keywordWatch(rows.sqp ?? [], rows.targeting ?? []), errors };
  const fresh = await store.getWorkspaceById(wsId);
  if (fresh?.amazon) { fresh.amazon.keywordWatch = { ...(fresh.amazon.keywordWatch ?? {}), [accountId]: { at: out.at, view: out.view } }; await store.saveWorkspace(fresh); }
  return out;
}
