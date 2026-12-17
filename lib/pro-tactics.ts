import { randomUUID } from "node:crypto";
import type { Pull } from "./datadoe-sync";
import type { ProductProfit } from "./profit";
import { brandPhrases } from "./rules/brand-split";
import { autoGroupOf, autoGroups, bestChild, brandDefense, organicCannibal, sponsoredBrands, sqpChoice, type ChildAd, type ProOut, type SqpRow, type TargetAgg } from "./rules/pro";
import { keywordWatch, type KeywordWatch } from "./rules/keyword-watch";
import { baRows, medianCpc, rankSearches, untestedKeywords, type RankProduct, type Suggested } from "./rules/rank";
import { sortFindings, type Finding, type Proposal } from "./rules/types";
import type { Run, Store, Workspace } from "./store/types";
import { brandSettings } from "./workspace";

/**
 * Pro tactics from the pull (Dec 8): maps DataDoe rows into lib/rules/pro.ts and saves one run (kind "sp_pro", codes
 * A/O/Q/E/V/Y) per account, plus a small view for the dashboard (findings + which data is switched on).
 * Weekly, not daily: these are 30-day views (SQP is weekly data), so 5 extra exports once a week (~10 DataDoe tokens
 * per account group) instead of every morning. Read-only; every change still needs approval.
 * Tables (columns checked on a real account Dec 8, from DataDoe's source metadata and two small samples):
 *  - Keyword Targeting Performance: every SP/SB/SD target per day; ad_keyword_id joins Ad Targets (raw) 100%
 *  - Ad Targets (raw): live bid per target (auto groups: SEARCH_CLOSE_MATCH… with their own bid)
 *  - Ad Performance by ASIN & Date: each product ad (child ASIN, SKU, ad ID) per day
 *  - Product Catalog by ASIN: child → parent ASIN (variation families)
 *  - SQP by ASIN (weekly): switched on per ASIN in DataDoe; without it, tactics 1 and 2 say how to switch it on
 */
export const PRO_KIND = "sp_pro";
export const PRO_EVERY_DAYS = 7;

export const PRO_PULLS = {
  targeting: { kind: "sp_campaign", table: "amazon_ads_targeting_by_campaign_by_date", query: "keyword targeting performance", days: 30, shape: "daily", optional: true, cols: { date: "_d", ad_keyword_id: "_kid", ad_targeting_id: "_tid", ad_targeting_text: "_txt", ad_keyword: "_kw", ad_match_type: "_mt", ad_campaign_type: "_type", ad_campaign_id: "_cid", ad_campaign_name: "_c", ad_group_id: "_gid", ad_group_name: "_g", ad_clicks: "_cl", ad_spend: "_sp", ad_sales: "_sa", ad_orders: "_o", ad_impressions: "_i" } },
  targets: { kind: "sp_campaign", table: "amazon_ads_targets_raw", query: "ad targets raw", days: 1, shape: "daily", optional: true, cols: { ad_target_id: "_id", ad_group_id: "_gid", ad_campaign_id: "_cid", ad_target_type: "_tt", ad_campaign_type: "_type", ad_target_negative: "_neg", ad_target_state: "_st", ad_target_bid: "_bid", ad_target_asin: "_asin" } },
  childAds: { kind: "sp_campaign", table: "amazon_ads_performance_by_child_asin_and_date", query: "ad performance by asin", days: 30, shape: "daily", optional: true, cols: { child_asin: "_asin", sku: "_sku", date: "_d", product_name: "_n", ad_campaign_type: "_type", ad_id: "_ad", ad_group_id: "_gid", ad_campaign_id: "_cid", ad_campaign_name: "_c", ad_campaign_status: "_cs", ad_clicks: "_cl", ad_orders: "_o", ad_spend: "_sp", ad_sales: "_sa" } },
  catalog: { kind: "business_report", table: "amazon_products_by_child_asin", query: "product catalog by asin", days: 1, shape: "daily", optional: true, cols: { child_asin: "_asin", parent_asin: "_p", product_name: "_n" } },
  sqp: { kind: "business_report", table: "amazon_child_product_organic_search_ranks_per_week", query: "search query performance", days: 35, shape: "daily", optional: true, cols: { child_asin: "_asin", date: "_d", search_query: "_q", search_query_volume: "_v", search_query_total_impression_count: "_ti", child_asin_impression_count: "_ai", child_asin_click_count: "_ac", search_query_total_click_count: "_tc", child_asin_purchase_count: "_ap", search_query_total_purchase_count: "_tp", child_asin_median_purchase_price_value: "_apr", search_query_total_median_purchase_price_value: "_tpr" } },
} satisfies Record<string, Pull>;
export type ProTable = keyof typeof PRO_PULLS;
/** ba: Brand Analytics Search Terms rows already filtered to searches that could fit a product (lib/rank-data.ts). */
export type ProRows = Partial<Record<ProTable | "ba", Record<string, unknown>[]>>;

const num = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,%\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const str = (v: unknown) => String(v ?? "").trim();
const adOf = (t: unknown): TargetAgg["ad"] => (/BRAND/i.test(str(t)) ? "sb" : /DISPLAY/i.test(str(t)) ? "sd" : "sp");
const AUTO_RAW: Record<string, string> = { SEARCH_CLOSE_MATCH: "close-match", SEARCH_LOOSE_MATCH: "loose-match", PRODUCT_SUBSTITUTES: "substitutes", PRODUCT_COMPLEMENTS: "complements" };

/** Targeting rows summed per target, with the live bid from Ad Targets (raw). Archived / negative targets are left out. */
export function targetAggs(rows: Record<string, unknown>[], raw: Record<string, unknown>[] = []): TargetAgg[] {
  const live = new Map<string, { bid?: number; state: string }>();
  for (const r of raw) {
    if (/true/i.test(str(r.ad_target_negative))) continue;
    const b = num(r.ad_target_bid);
    live.set(str(r.ad_target_id), { bid: b > 0 ? b : undefined, state: str(r.ad_target_state) });
  }
  const m = new Map<string, TargetAgg>();
  for (const r of rows) {
    const id = str(r.ad_keyword_id) || str(r.ad_targeting_id);
    const mt = str(r.ad_match_type);
    // Keywords: the keyword. Auto groups: "close-match"… Expressions: the readable form (category="Fitness Planners").
    const text = mt === "TARGETING_EXPRESSION_PREDEFINED" ? (autoGroupOf(str(r.ad_targeting_text)) ?? str(r.ad_targeting_text)) : /^(EXACT|PHRASE|BROAD)$/.test(mt) ? str(r.ad_keyword) || str(r.ad_targeting_text) : str(r.ad_targeting_text) || str(r.ad_keyword);
    if (!text) continue;
    const key = id || `${str(r.ad_group_id)}|${text.toLowerCase()}|${mt}`;
    const e = m.get(key) ?? { ad: adOf(r.ad_campaign_type), campaign: str(r.ad_campaign_name), campaignId: str(r.ad_campaign_id) || undefined, adGroup: str(r.ad_group_name), adGroupId: str(r.ad_group_id) || undefined, text, targetId: id || undefined, matchType: /^(EXACT|PHRASE|BROAD)$/.test(mt) ? mt : undefined, clicks: 0, spend: 0, sales: 0, orders: 0, impressions: 0 };
    e.clicks += num(r.ad_clicks); e.spend += num(r.ad_spend); e.sales += num(r.ad_sales); e.orders += num(r.ad_orders); e.impressions += num(r.ad_impressions);
    m.set(key, e);
  }
  const out: TargetAgg[] = [];
  for (const t of m.values()) {
    const l = t.targetId ? live.get(t.targetId) : undefined;
    if (raw.length && t.targetId && l && !/ENABLED/i.test(l.state)) continue; // paused / archived since: nothing to tune
    out.push({ ...t, ...(l?.bid ? { bid: l.bid } : {}) });
  }
  return out;
}

/** ASINs your own (non-negative, enabled) product targets already point at. */
export function targetedAsins(raw: Record<string, unknown>[]): Set<string> {
  return new Set(raw.filter((r) => !/true/i.test(str(r.ad_target_negative)) && /ENABLED/i.test(str(r.ad_target_state)) && str(r.ad_target_asin)).map((r) => str(r.ad_target_asin).toUpperCase()));
}

export function sqpRows(rows: Record<string, unknown>[]): SqpRow[] {
  // Weekly rows: sum the ASIN's own counts across weeks; search totals per week are summed too (each week once per ASIN).
  const m = new Map<string, SqpRow & { weeks: Set<string> }>();
  for (const r of rows) {
    const asin = str(r.child_asin).toUpperCase(), query = str(r.search_query).toLowerCase(), wk = str(r.date).slice(0, 10);
    if (!asin || !query) continue;
    const k = `${asin}|${query}`;
    const e = m.get(k) ?? { asin, query, volume: 0, asinImpr: 0, totalImpr: 0, asinClicks: 0, totalClicks: 0, asinPurchases: 0, totalPurchases: 0, weeks: new Set<string>() };
    e.asinImpr += num(r.child_asin_impression_count); e.asinClicks += num(r.child_asin_click_count); e.asinPurchases += num(r.child_asin_purchase_count);
    if (!e.weeks.has(wk)) { e.weeks.add(wk); e.volume += num(r.search_query_volume); e.totalImpr += num(r.search_query_total_impression_count); e.totalClicks += num(r.search_query_total_click_count); e.totalPurchases += num(r.search_query_total_purchase_count); }
    const ap = num(r.child_asin_median_purchase_price_value), tp = num(r.search_query_total_median_purchase_price_value);
    if (ap > 0) e.asinPrice = ap; if (tp > 0) e.marketPrice = tp;
    m.set(k, e);
  }
  return [...m.values()].map(({ weeks: _w, ...x }) => x);
}

export function childAds(rows: Record<string, unknown>[], catalog: Record<string, unknown>[] = []): ChildAd[] {
  const parent = new Map(catalog.map((r) => [str(r.child_asin).toUpperCase(), { p: str(r.parent_asin).toUpperCase(), n: str(r.product_name) }]));
  const m = new Map<string, ChildAd>();
  for (const r of rows) {
    if (adOf(r.ad_campaign_type) !== "sp" || /paused|archived/i.test(str(r.ad_campaign_status))) continue;
    const asin = str(r.child_asin).toUpperCase(), g = str(r.ad_group_id);
    if (!asin || !g) continue;
    const k = `${g}|${asin}`;
    const c = parent.get(asin);
    const e = m.get(k) ?? { asin, sku: str(r.sku) || undefined, parent: c?.p || undefined, title: (str(r.product_name) || c?.n || "").slice(0, 60) || undefined, campaign: str(r.ad_campaign_name), campaignId: str(r.ad_campaign_id) || undefined, adGroupId: g, adId: str(r.ad_id) || undefined, clicks: 0, orders: 0, spend: 0, sales: 0 };
    e.clicks += num(r.ad_clicks); e.orders += num(r.ad_orders); e.spend += num(r.ad_spend); e.sales += num(r.ad_sales);
    m.set(k, e);
  }
  return [...m.values()];
}

export interface ProView {
  at: string;
  findings: Finding[];
  /** What each tactic ran on, so the dashboard can say what's missing ("switch on SQP in DataDoe"). */
  has: { targeting: boolean; bids: boolean; sqp: boolean; childAds: boolean; catalog: boolean; ba?: boolean; suggested?: boolean };
  counts: Record<"auto" | "organic" | "sqp" | "defense" | "sb" | "child", number> & { rank?: number };
  /** Keyword watch (Dec 17): your share of each top search, week on week (lib/rules/keyword-watch.ts). */
  keywords?: KeywordWatch;
}

/** All six tactics for one account from the exported rows (pure apart from the settings read). */
export function proTactics(ws: Workspace, brand: string, rows: ProRows, products: ProductProfit[] = [], days = 30, suggested: Map<string, Suggested[]> = new Map()): { proposals: Proposal[]; view: Omit<ProView, "at"> } {
  const st = brandSettings(ws, brand);
  const s = { targetAcos: st.targetAcos, breakevenAcos: st.breakevenAcos, days, brands: brandPhrases([...(st.brandTerms ?? []), brand]) };
  const targets = targetAggs(rows.targeting ?? [], rows.targets ?? []);
  const sqp = sqpRows(rows.sqp ?? []);
  const adClicks = new Map<string, number>();
  for (const t of targets) if (t.ad === "sp") adClicks.set(t.text.toLowerCase(), (adClicks.get(t.text.toLowerCase()) ?? 0) + t.clicks);
  const own = products.filter((p) => p.asin && p.sku).map((p) => ({ asin: p.asin, sku: p.sku, title: p.title, orders: p.units, sales: p.sales }));
  const parts: Record<"auto" | "organic" | "sqp" | "defense" | "sb" | "child", ProOut> = {
    auto: autoGroups(targets, s),
    organic: sqp.length ? organicCannibal(sqp, targets, adClicks, s) : { findings: [], proposals: [] },
    sqp: sqp.length ? sqpChoice(sqp, targets, s) : { findings: [], proposals: [] },
    defense: brandDefense(own, targetedAsins(rows.targets ?? []), { hasAds: targets.some((t) => t.ad === "sp" && t.spend > 0) }),
    sb: sponsoredBrands(targets, s),
    child: bestChild(childAds(rows.childAds ?? [], rows.catalog ?? []), s),
  };
  // Keywords to rank for (lib/rules/rank.ts): R from Brand Analytics, K from Amazon's suggestions; never the same search twice.
  const rp = rankProducts(products);
  const rs = { brands: s.brands, targeted: targetedKeywords(targets), cpc: medianCpc(targets) };
  const r = rankSearches(baRows(rows.ba ?? []), rp, rs);
  const k = untestedKeywords(suggested, rp.filter((p) => suggested.has(p.asin.toUpperCase())), { ...rs, taken: new Set(r.proposals.map((p) => p.target)) });
  const rank: ProOut = { findings: r.findings, proposals: [...r.proposals, ...k] };
  return {
    proposals: [...Object.values(parts).flatMap((p) => p.proposals), ...rank.proposals],
    view: {
      findings: sortFindings([...Object.values(parts).flatMap((p) => p.findings), ...rank.findings]).slice(0, 20),
      has: { targeting: targets.length > 0, bids: targets.some((t) => t.bid), sqp: sqp.length > 0, childAds: (rows.childAds ?? []).length > 0, catalog: (rows.catalog ?? []).length > 0, ba: (rows.ba ?? []).length > 0, suggested: suggested.size > 0 },
      counts: { ...(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, v.proposals.length])) as ProView["counts"]), rank: rank.proposals.length },
      keywords: keywordWatch(rows.sqp ?? [], rows.targeting ?? []),
    },
  };
}

/** Run, save (even empty, so last week's jobs don't linger) and return the view. */
export async function runPro(store: Store, ws: Workspace, brand: string, rows: ProRows, products: ProductProfit[] = [], now = new Date(), suggested?: Map<string, Suggested[]>): Promise<ProView> {
  const { proposals, view } = proTactics(ws, brand, rows, products, 30, suggested);
  const at = now.toISOString();
  const run: Run = { id: randomUUID(), workspaceId: ws.id, brand, kind: PRO_KIND, createdAt: at, proposals };
  await store.addRun(run);
  return { ...view, at };
}

/** Your products that can be advertised (an ASIN and a SKU), best sellers first. */
export function rankProducts(products: ProductProfit[]): RankProduct[] {
  return products.filter((p) => p.asin && p.sku).map((p) => ({ asin: p.asin.toUpperCase(), sku: p.sku, title: p.title, sales: p.sales })).sort((a, b) => b.sales - a.sales);
}

/** Every keyword you already bid on (Sponsored Products and Brands, any match type), lower-case. */
export function targetedKeywords(targets: TargetAgg[]): Set<string> {
  return new Set(targets.filter((t) => t.matchType).map((t) => t.text.trim().toLowerCase()));
}

/** The products to ask Amazon for keyword suggestions: the top 3 by ad sales (one read Action each, weekly). */
export function suggestAsins(rows: ProRows, products: ProductProfit[], max = 3): string[] {
  const own = new Set(rankProducts(products).map((p) => p.asin));
  const ads = childAds(rows.childAds ?? []).filter((a) => own.has(a.asin));
  const by = new Map<string, number>();
  for (const a of ads) by.set(a.asin, (by.get(a.asin) ?? 0) + a.sales);
  return [...by.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a).slice(0, max);
}

/** Due once a week per account (or never run). */
export const proDue = (ws: Workspace | null | undefined, accountId: string, now = new Date()) => {
  const v = ws?.amazon?.pro?.[accountId];
  const at = v?.at;
  return !at || !v?.keywords || now.getTime() - Date.parse(at) >= (PRO_EVERY_DAYS - 0.5) * 86_400_000;
};

/** The newest Keyword watch for an account: the weekly pro run's or an on-demand check's. */
export function keywordWatchOf(ws: Workspace, accountId: string): { at: string; view: KeywordWatch } | undefined {
  const a = ws.amazon?.pro?.[accountId];
  const b = ws.amazon?.keywordWatch?.[accountId];
  const weekly = a?.keywords ? { at: a.at, view: a.keywords } : undefined;
  if (!weekly) return b;
  if (!b) return weekly;
  return b.at > weekly.at ? b : weekly;
}
