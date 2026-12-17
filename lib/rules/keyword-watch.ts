/**
 * Keyword watch (Dec 17): for your most important searches, is the product winning more of the search or slipping?
 * Amazon gives no organic rank position, so this uses its own shares instead (no scraping):
 *  - SQP (Search Query Performance, weekly, per child ASIN): your share of the search's impressions, clicks and
 *    purchases each week, summed over your ASINs. Trend = latest week's impression share vs the weeks before.
 *  - Without SQP: your ads' impressions per keyword, last 14 days vs the 14 before (ads only, says so).
 * Each row gets one plain next step. Pure and unit-tested (lib/rules/keyword-watch.test.ts).
 */

export type Trend = "up" | "down" | "steady" | "new";
export interface KeywordWatchRow {
  search: string;
  source: "sqp" | "ads";
  /** SQP: share of the search's impressions / clicks / purchases you got, latest week (0–1). */
  imprShare?: number; clickShare?: number; buyShare?: number;
  /** SQP: share of impressions over the earlier weeks (0–1), for the trend. */
  imprSharePrev?: number;
  /** SQP: shoppers searching it, latest week. */
  volume?: number;
  /** Your ads on this exact keyword, whole window. */
  ad?: { clicks: number; spend: number; orders: number; impressions: number; impressionsPrev?: number };
  trend: Trend;
  /** One plain next step. */
  next: string;
}
export interface KeywordWatch { source: "sqp" | "ads" | "none"; weeks?: number; rows: KeywordWatchRow[] }

const num = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,%\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const str = (v: unknown) => String(v ?? "").trim();
const lc = (v: unknown) => str(v).toLowerCase();
const share = (a: number, t: number) => (t > 0 ? Math.min(1, a / t) : 0);

/** Trend from a share now vs before: ±15% relative and at least half a point of share. */
export function trendOf(now: number, prev: number | undefined): Trend {
  if (prev === undefined) return "new";
  if (prev <= 0) return now > 0 ? "up" : "steady";
  const rel = (now - prev) / prev, abs = Math.abs(now - prev);
  if (rel >= 0.15 && abs >= 0.005) return "up";
  if (rel <= -0.15 && abs >= 0.005) return "down";
  return "steady";
}

type Ad = NonNullable<KeywordWatchRow["ad"]>;
/** Your ads per exact keyword text (targeting rows, daily): totals plus the last 14 days vs the 14 before. */
export function adsByKeyword(targeting: Record<string, unknown>[]): Map<string, Ad> {
  const days = [...new Set(targeting.map((r) => str(r.date).slice(0, 10)).filter(Boolean))].sort();
  const last = days[days.length - 1] ?? "";
  const cut = (n: number) => { const d = new Date(`${last}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const c14 = last ? cut(14) : "", c28 = last ? cut(28) : "";
  const m = new Map<string, Ad>();
  for (const r of targeting) {
    const kw = lc(r.ad_keyword) || lc(r.ad_targeting_text);
    if (!kw || /^(asin|category)[=-]|^(close|loose)-match$|^(substitutes|complements)$|^search_|^product_/i.test(kw)) continue;
    const e = m.get(kw) ?? { clicks: 0, spend: 0, orders: 0, impressions: 0, impressionsPrev: 0 };
    e.clicks += num(r.ad_clicks); e.spend += num(r.ad_spend); e.orders += num(r.ad_orders);
    const d = str(r.date).slice(0, 10), i = num(r.ad_impressions);
    if (d > c14) e.impressions += i; else if (d > c28) e.impressionsPrev = (e.impressionsPrev ?? 0) + i;
    m.set(kw, e);
  }
  for (const e of m.values()) e.spend = Math.round(e.spend * 100) / 100;
  return m;
}

function nextStep(r: Omit<KeywordWatchRow, "next">): string {
  const ads = r.ad && r.ad.clicks > 0;
  if (r.source === "sqp") {
    const i = r.imprShare ?? 0, c = r.clickShare ?? 0, b = r.buyShare ?? 0;
    if (r.trend === "down") return ads ? "Slipping: check this keyword's bid and top-of-search placement before raising anything else." : "Slipping and not in your ads: add it to a Rank campaign (Searches to rank for).";
    if (i > 0 && c < i * 0.6) return "Shown but not clicked: main image, price or title loses the click here.";
    if (c > 0 && b < c * 0.6) return "Clicked but not bought: price, reviews or the listing lose the sale here.";
    if (i < 0.02 && (r.volume ?? 0) > 0) return ads ? "Hardly seen yet: keep the ads steady and put this search in the title." : "Hardly seen: put this search in the title and test it in an exact campaign.";
    if (r.trend === "up") return "Gaining: hold the bid, don't cut it while it climbs.";
    return "Holding: nothing to change this week.";
  }
  if (r.trend === "down") return "Your ads are shown less: check the bid and the budget isn't running out early.";
  if (r.trend === "up") return "Your ads are shown more: hold the bid while it converts.";
  if (r.ad && r.ad.clicks >= 10 && r.ad.orders === 0) return "Clicks but no orders: it's in Today's work as a bid cut or negative.";
  return "Holding: switch on Search Query Performance in DataDoe to see organic share too.";
}

/** The watch list: SQP when present, else ads. `max` rows, most important searches first. */
export function keywordWatch(sqp: Record<string, unknown>[], targeting: Record<string, unknown>[], max = 20): KeywordWatch {
  const ads = adsByKeyword(targeting);
  if (sqp.length) {
    // Per search per week: your counts summed over ASINs; the search's totals once per week.
    type W = { ai: number; ac: number; ap: number; ti: number; tc: number; tp: number; v: number; seen: Set<string> };
    const m = new Map<string, Map<string, W>>();
    for (const r of sqp) {
      const q = lc(r.search_query), wk = str(r.date).slice(0, 10), asin = str(r.child_asin).toUpperCase();
      if (!q || !wk) continue;
      const weeks = m.get(q) ?? new Map<string, W>();
      const w = weeks.get(wk) ?? { ai: 0, ac: 0, ap: 0, ti: 0, tc: 0, tp: 0, v: 0, seen: new Set<string>() };
      if (asin && w.seen.has(asin)) continue;
      w.seen.add(asin);
      w.ai += num(r.child_asin_impression_count); w.ac += num(r.child_asin_click_count); w.ap += num(r.child_asin_purchase_count);
      w.ti = Math.max(w.ti, num(r.search_query_total_impression_count)); w.tc = Math.max(w.tc, num(r.search_query_total_click_count));
      w.tp = Math.max(w.tp, num(r.search_query_total_purchase_count)); w.v = Math.max(w.v, num(r.search_query_volume));
      weeks.set(wk, w); m.set(q, weeks);
    }
    let maxWeeks = 0;
    const rows = [...m.entries()].map(([search, weeks]) => {
      const ks = [...weeks.keys()].sort();
      maxWeeks = Math.max(maxWeeks, ks.length);
      const now = weeks.get(ks[ks.length - 1])!, before = ks.slice(0, -1).map((k) => weeks.get(k)!);
      const prevAi = before.reduce((s, w) => s + w.ai, 0), prevTi = before.reduce((s, w) => s + w.ti, 0);
      const imprShare = share(now.ai, now.ti), imprSharePrev = before.length ? share(prevAi, prevTi) : undefined;
      const base = { search, source: "sqp" as const, imprShare, clickShare: share(now.ac, now.tc), buyShare: share(now.ap, now.tp), imprSharePrev, volume: now.v, ad: ads.get(search), trend: trendOf(imprShare, imprSharePrev) };
      const weight = [...weeks.values()].reduce((s, w) => s + w.ap * 100 + w.ac * 5 + w.ai * 0.01, 0) + now.v * 0.001;
      return { row: { ...base, next: nextStep(base) }, weight };
    });
    return { source: "sqp", weeks: maxWeeks, rows: rows.sort((a, b) => b.weight - a.weight).slice(0, max).map((x) => x.row) };
  }
  if (ads.size) {
    const rows = [...ads.entries()].filter(([, a]) => a.impressions + (a.impressionsPrev ?? 0) > 0).map(([search, a]) => {
      const base = { search, source: "ads" as const, ad: a, trend: a.impressionsPrev ? trendOf(a.impressions, a.impressionsPrev) : ("new" as Trend) };
      return { row: { ...base, next: nextStep(base) }, weight: a.orders * 100 + a.clicks * 5 + a.spend };
    });
    return { source: "ads", rows: rows.sort((a, b) => b.weight - a.weight).slice(0, max).map((x) => x.row) };
  }
  return { source: "none", rows: [] };
}
