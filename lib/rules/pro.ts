import { isBrandText } from "./brand-split";
import { r2, type Finding, type Proposal } from "./types";

/**
 * Pro tactics (Dec 8, docs/PRO-TACTICS.md gaps 1–6): what a top PPC manager does beyond negatives, harvest, bids and
 * budgets. Pure functions over rows the daily pull maps (lib/pro-tactics.ts); every proposal reuses an apply path that
 * already exists (kind "bid" → AMAZON_ADS_TARGETS_UPDATE, judged like any bid) or a small new one ("defense" → a
 * product-targeting campaign on your own ASINs, "child" → swap the product ad to the best variation).
 *   1. organicCannibal  O codes  lower bids on searches you already win organically (SQP)
 *   2. sqpChoice        Q codes  push searches where the listing converts above market; flag where it converts below
 *   3. autoGroups       A codes  separate bids for close / loose / substitutes / complements
 *   4. brandDefense     E codes  product-targeting campaign on your own ASINs
 *   5. sponsoredBrands  V codes  Sponsored Brands keyword bids (+ SB / SD summaries)
 *   6. bestChild        Y codes  advertise the variation that converts best
 * Hard caps (lib/amazon/caps.ts) still apply on apply: bids move ≤ 20% a step.
 */

export interface ProSettings { targetAcos: number; breakevenAcos: number; /** days the rows cover (for $/month) */ days: number; /** brand names: brand searches are protected */ brands?: string[] }

/** One keyword / target over the period (DataDoe Keyword Targeting Performance, summed), with its live bid (Ad Targets raw). */
export interface TargetAgg {
  ad: "sp" | "sb" | "sd";
  campaign: string; campaignId?: string; adGroup: string; adGroupId?: string;
  /** keyword, "close-match"…, or "asin=…" */
  text: string; targetId?: string; matchType?: string;
  clicks: number; spend: number; sales: number; orders: number; impressions: number;
  bid?: number;
}

/** Search Query Performance (Brand Analytics), one search × one of your ASINs, summed over the weeks pulled. */
export interface SqpRow {
  asin: string; query: string; volume: number;
  asinImpr: number; totalImpr: number; asinClicks: number; totalClicks: number; asinPurchases: number; totalPurchases: number;
  asinPrice?: number; marketPrice?: number;
}

/** One product ad (child ASIN) in one ad group over the period (Ad Performance by ASIN & Date, summed). */
export interface ChildAd { asin: string; sku?: string; parent?: string; title?: string; campaign: string; campaignId?: string; adGroupId?: string; adId?: string; clicks: number; orders: number; spend: number; sales: number }

export interface ProOut { findings: Finding[]; proposals: Proposal[] }

const acos = (t: { spend: number; sales: number }) => (t.sales > 0 ? t.spend / t.sales : Infinity);
const pct = (n: number) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : "no sales");
/** "12% ACoS" or "no sales". */
const acosTxt = (n: number) => (Number.isFinite(n) ? `${Math.round(n * 100)}% ACoS` : "no sales");
/** Amazon target expressions in words: asin="B0…" → product B0…, category="123" → category 123. */
export const targetLabel = (t: string) => t.replace(/^asin(?:-expanded)?="?([^"]+)"?$/i, "product $1").replace(/^category="?([^"]+)"?$/i, "category $1");
const $ = (n: number) => `$${n.toFixed(n < 10 ? 2 : 0)}`;
const lc = (s: string) => s.trim().toLowerCase();
const perMonth = (n: number, days: number) => (days > 0 ? r2((n * 30) / days) : 0);
/** Amazon's minimum bids: Sponsored Products $0.02, Sponsored Brands $0.10. */
const MIN_BID = { sp: 0.02, sb: 0.1, sd: 0.02 } as const;
export const DOWN = 0.8, UP = 1.15;
const step = (bid: number, f: number, ad: TargetAgg["ad"]) => Math.max(MIN_BID[ad], r2(bid * f));

/** Profit change of a bid move, the same simple model as lib/rules/bids.ts: clicks, spend and sales scale with the move. */
function bidValue(t: { spend: number; sales: number }, f: number, s: ProSettings): number {
  const share = Math.abs(1 - f);
  const v = f < 1 ? share * (t.spend - t.sales * s.breakevenAcos) : share * (t.sales * s.breakevenAcos - t.spend);
  return perMonth(Math.max(0, v), s.days);
}

function bidProposal(t: TargetAgg, f: number, reason: string, s: ProSettings, code: string): Proposal {
  const to = step(t.bid!, f, t.ad);
  return {
    code, kind: "bid", campaign: t.campaign, adGroup: t.adGroup, target: t.text, ...(t.matchType ? { matchType: t.matchType } : {}),
    current: t.bid, proposed: to, changePct: Math.round((to / t.bid! - 1) * 100), reason, valueMonthly: bidValue(t, f, s),
    before: { spendPerDay: r2(t.spend / s.days), salesPerDay: r2(t.sales / s.days), clicksPerDay: r2(t.clicks / s.days), ordersPerDay: r2(t.orders / s.days), acos: t.sales > 0 ? r2(t.spend / t.sales) : -1 },
    undo: `Set the bid on ${t.text} back to $${t.bid!.toFixed(2)}.`,
    ids: { campaignId: t.campaignId, adGroupId: t.adGroupId, keywordId: t.targetId },
    ...(t.ad === "sb" ? { ad: "sb" as const } : {}),
  };
}

// ── 3. Auto campaign targeting groups ───────────────────────────────────────────────────────────────────────────
export const AUTO_GROUPS = ["close-match", "loose-match", "substitutes", "complements"] as const;
const AUTO_LABEL: Record<string, string> = { "close-match": "Close match", "loose-match": "Loose match", substitutes: "Substitutes", complements: "Complements" };
export const autoGroupOf = (text: string) => { const t = lc(text).replace(/_/g, "-"); return (AUTO_GROUPS as readonly string[]).includes(t) ? t : null; };
const AUTO_MIN_CLICKS = 20;

/**
 * An auto campaign bids on four groups, and they rarely earn the same. Pros give each its own bid and cut the wide
 * ones (loose match, complements) early:
 *  - any group above break-even ACoS (≥ $15 spend), or no orders after 25+ clicks → bid −20%
 *  - loose match / complements also come down above target ACoS (they're the cheapest to give up)
 *  - a group at ≤ 70% of target ACoS with 3+ orders → bid +15%
 * Needs 20+ clicks, the live bid and the target ID (no ID: a finding only).
 */
export function autoGroups(rows: TargetAgg[], s: ProSettings): ProOut {
  const findings: Finding[] = [], proposals: Proposal[] = [];
  let n = 0;
  for (const t of rows) {
    const g = autoGroupOf(t.text);
    if (!g || t.ad !== "sp" || t.clicks < AUTO_MIN_CLICKS) continue;
    const a = acos(t), wide = g === "loose-match" || g === "complements";
    const stats = `${AUTO_LABEL[g]} in ${t.campaign}: ${acosTxt(a)} on ${t.clicks} clicks, ${t.orders} order${t.orders === 1 ? "" : "s"}, ${$(t.spend)} spend (target ${pct(s.targetAcos)}, break-even ${pct(s.breakevenAcos)}).`;
    let f = 0, why = "";
    if ((a > s.breakevenAcos && t.spend >= 15) || (t.orders === 0 && t.clicks >= 25)) { f = DOWN; why = `${stats} It loses money, so its bid comes down 20%. The other auto groups keep their bids.`; }
    else if (wide && a > s.targetAcos && t.spend >= 10) { f = DOWN; why = `${stats} ${AUTO_LABEL[g]} is the widest net in an auto campaign and runs above target, so it's the first to cut (−20%).`; }
    else if (a <= s.targetAcos * 0.7 && t.orders >= 3) { f = UP; why = `${stats} It converts well under target, so it gets +15% while the others stay put.`; }
    if (!f) continue;
    if (typeof t.bid === "number" && t.bid > 0 && t.targetId) proposals.push(bidProposal({ ...t, text: g }, f, why, s, `A${++n}`));
    else findings.push({ severity: f < 1 ? "high" : "medium", title: `${t.campaign}: ${AUTO_LABEL[g]} ${f < 1 ? "overspends" : "is a winner"}`, detail: `${why} Its bid isn't in the data yet, so change it in the Ads console (Targeting tab of the auto ad group).`, valueMonthly: bidValue(t, f, s) });
  }
  return { findings, proposals };
}

// ── 1. Organic vs paid cannibalization ──────────────────────────────────────────────────────────────────────────
/** Your share of a search's clicks that ads didn't buy. 30%+ means you already win this search on your own listing. */
export const ORGANIC_SHARE_MIN = 0.3;

/** SQP rows → one line per search (all your ASINs together). */
export function sqpBySearch(rows: SqpRow[]): Map<string, SqpRow & { asins: string[] }> {
  const m = new Map<string, SqpRow & { asins: string[] }>();
  for (const r of rows) {
    const k = lc(r.query);
    const e = m.get(k);
    if (!e) { m.set(k, { ...r, query: k, asins: [r.asin] }); continue; }
    // Search-level totals are the same on every row of a search: keep the biggest, don't add them up.
    e.asinImpr += r.asinImpr; e.asinClicks += r.asinClicks; e.asinPurchases += r.asinPurchases; e.asins.push(r.asin);
    e.volume = Math.max(e.volume, r.volume); e.totalImpr = Math.max(e.totalImpr, r.totalImpr); e.totalClicks = Math.max(e.totalClicks, r.totalClicks); e.totalPurchases = Math.max(e.totalPurchases, r.totalPurchases);
  }
  return m;
}

/**
 * Ads on a search you already win organically often buy sales you'd get for free. With SQP (your clicks on each
 * search, all of them) and the ads' own clicks on it, organic clicks ≈ SQP clicks − ad clicks.
 *  - Organic share of the search's clicks ≥ 30%, your exact keyword on it spent ≥ $20 and runs above 60% of target
 *    ACoS → lower that bid 20% and watch total sales (the result check compares the keyword; SQP shows the total).
 *  - Brand searches are left alone (brand defense: competitors bid on them).
 * The $ is half the spend a −20% bid saves: an honest guess, since some of those sales won't come back organically.
 */
export function organicCannibal(sqp: SqpRow[], targets: TargetAgg[], adClicksBySearch: Map<string, number>, s: ProSettings): ProOut {
  const findings: Finding[] = [], proposals: Proposal[] = [];
  const by = sqpBySearch(sqp);
  let n = 0;
  for (const t of targets) {
    if (t.ad !== "sp" || !/exact/i.test(t.matchType ?? "")) continue;
    const q = by.get(lc(t.text));
    if (!q || q.totalClicks < 50 || t.spend < 20) continue;
    if (s.brands?.length && isBrandText(t.text, s.brands)) continue;
    const organic = Math.max(0, q.asinClicks - (adClicksBySearch.get(lc(t.text)) ?? t.clicks));
    const share = organic / q.totalClicks;
    if (share < ORGANIC_SHARE_MIN || acos(t) < s.targetAcos * 0.6) continue;
    const why = `"${t.text}": you already get ${Math.round(share * 100)}% of this search's clicks without ads (${organic} of ${q.totalClicks} in Search Query Performance), and the ad spent ${$(t.spend)} at ${acosTxt(acos(t))}. A 20% lower bid tests whether those sales come in free; total sales on the search show it.`;
    if (typeof t.bid === "number" && t.bid > 0 && t.targetId) {
      const p = bidProposal(t, DOWN, why, s, `O${++n}`);
      proposals.push({ ...p, valueMonthly: perMonth(t.spend * 0.2 * 0.5, s.days) });
    } else findings.push({ severity: "medium", title: `"${t.text}": paying for clicks you'd get free`, detail: why, valueMonthly: perMonth(t.spend * 0.2 * 0.5, s.days) });
  }
  return { findings, proposals };
}

// ── 2. SQP keyword choice ───────────────────────────────────────────────────────────────────────────────────────
/**
 * Search Query Performance shows, per search, how your listing converts against everyone else's:
 *  - converts ≥ 1.25× the market and you get < 15% of its clicks → push: +15% on your exact keyword for it (when it's
 *    at or under target ACoS); not targeted yet → a finding to add it.
 *  - converts ≤ 0.6× the market on 20+ clicks → fix the listing first (price vs the search's median, images, reviews):
 *    more ad spend there buys clicks that don't buy. A finding, never a bid raise.
 */
export function sqpChoice(sqp: SqpRow[], targets: TargetAgg[], s: ProSettings): ProOut {
  const findings: Finding[] = [], proposals: Proposal[] = [];
  const exact = new Map(targets.filter((t) => t.ad === "sp" && /exact/i.test(t.matchType ?? "")).map((t) => [lc(t.text), t]));
  let n = 0;
  const rows = [...sqpBySearch(sqp).values()].filter((q) => q.asinClicks >= 20 && q.totalClicks > 0 && q.totalPurchases > 0).sort((a, b) => b.volume - a.volume);
  for (const q of rows) {
    const ours = q.asinPurchases / q.asinClicks, market = q.totalPurchases / q.totalClicks, share = q.asinClicks / q.totalClicks;
    const line = `"${q.query}": your listing converts ${(ours * 100).toFixed(1)}% of clicks into orders vs ${(market * 100).toFixed(1)}% for the whole search, and you get ${Math.round(share * 100)}% of its ${q.totalClicks.toLocaleString("en-US")} clicks (Search Query Performance).`;
    if (ours >= market * 1.25 && share < 0.15) {
      const t = exact.get(q.query);
      if (t && typeof t.bid === "number" && t.bid > 0 && t.targetId && acos(t) <= s.targetAcos) {
        proposals.push(bidProposal(t, UP, `${line} Shoppers who click you buy more than average, so more of this search pays: +15% on its exact keyword (${acosTxt(acos(t))} now).`, s, `Q${++n}`));
      } else if (!t) {
        findings.push({ severity: "medium", title: `Push "${q.query}": you convert above the market`, detail: `${line} You don't have it as an exact keyword yet. Add it so you can bid on it on purpose.`, line: "Shoppers pick you when they see you. Show up more.", valueMonthly: 0 });
      }
    } else if (ours <= market * 0.6) {
      const price = q.asinPrice && q.marketPrice ? ` Your median price $${q.asinPrice.toFixed(2)} vs $${q.marketPrice.toFixed(2)} for the search.` : "";
      findings.push({ severity: "high", title: `Fix the listing before buying more "${q.query}" clicks`, detail: `${line}${price} Shoppers click and then buy elsewhere: check price, main image, reviews and the first bullet against the top results. I won't raise bids here until it converts.`, line: "Clicks aren't the problem. The page is.", valueMonthly: 0 });
    }
  }
  return { findings: findings.slice(0, 8), proposals };
}

// ── 4. Brand defense ────────────────────────────────────────────────────────────────────────────────────────────
export interface OwnProduct { asin: string; sku: string; title?: string; orders: number; sales: number }
/** Bid for your own detail pages: cheap clicks, usually your lowest ACoS. */
export const DEFENSE_BID = 0.4;

/**
 * Competitors buy ad slots on your product pages. A product-targeting campaign on your own ASINs, advertising your
 * other products, takes those slots back (and cross-sells). Proposed when 2+ of your products sell and some of them
 * aren't product-targeted by any of your campaigns yet. One E code per ASIN to defend; approving creates one
 * campaign ("Rocco · Brand defense", $10/day) with your selling SKUs as ads and these ASINs as targets at $0.40.
 */
export function brandDefense(products: OwnProduct[], targetedAsins: Set<string>, o: { hasAds: boolean }): ProOut {
  const selling = products.filter((p) => p.asin && p.sku && p.orders >= 3).sort((a, b) => b.sales - a.sales);
  if (!o.hasAds || selling.length < 2) return { findings: [], proposals: [] };
  const open = selling.filter((p) => !targetedAsins.has(p.asin.toUpperCase())).slice(0, 10);
  if (!open.length) return { findings: [{ severity: "win", title: "Your product pages are defended", detail: `All ${selling.length} selling products are already product-targeted by your own campaigns.`, valueMonthly: 0 }], proposals: [] };
  const proposals: Proposal[] = open.map((p, i) => ({
    code: `E${i + 1}`, kind: "defense", campaign: "Rocco · Brand defense", adGroup: "Own products", target: p.asin.toUpperCase(), matchType: "product", proposed: DEFENSE_BID,
    reason: `${p.title ? `${p.title}: ` : ""}${p.orders} orders, $${Math.round(p.sales)} sales in the period, and none of your campaigns target its page. Competitors can take the ad slots on it; a $${DEFENSE_BID.toFixed(2)} product target with your other products keeps them yours.`,
    valueMonthly: 0, undo: "Pause the Rocco · Brand defense campaign.", skus: selling.slice(0, 10).map((x) => x.sku),
  }));
  return { findings: [], proposals };
}

// ── 5. Sponsored Brands (and Display) ───────────────────────────────────────────────────────────────────────────
/**
 * Sponsored Brands keywords get the same discipline as Sponsored Products: −20% above break-even (≥ $20 spend) or no
 * orders after 30+ clicks, +15% at ≤ 70% of target with 3+ orders. Applied with adProduct SPONSORED_BRANDS. Plus one
 * summary finding per ad type (SB, SD) so their spend is never invisible.
 */
export function sponsoredBrands(rows: TargetAgg[], s: ProSettings): ProOut {
  const findings: Finding[] = [], proposals: Proposal[] = [];
  let n = 0;
  for (const t of rows) {
    if (t.ad !== "sb" || t.clicks < 20 || autoGroupOf(t.text)) continue;
    const a = acos(t);
    const stats = `Sponsored Brands ${/=/.test(t.text) ? targetLabel(t.text) : `"${t.text}"`} in ${t.campaign}: ${acosTxt(a)} on ${t.clicks} clicks, ${t.orders} order${t.orders === 1 ? "" : "s"}, ${$(t.spend)} spend.`;
    let f = 0, why = "";
    if ((a > s.breakevenAcos && t.spend >= 20) || (t.orders === 0 && t.clicks >= 30)) { f = DOWN; why = `${stats} Above break-even (${pct(s.breakevenAcos)}): −20%.`; }
    else if (a <= s.targetAcos * 0.7 && t.orders >= 3) { f = UP; why = `${stats} Well under your ${pct(s.targetAcos)} target: +15%.`; }
    if (!f) continue;
    if (typeof t.bid === "number" && t.bid > 0 && t.targetId) proposals.push(bidProposal(t, f, why, s, `V${++n}`));
    else findings.push({ severity: f < 1 ? "high" : "medium", title: `Sponsored Brands ${/=/.test(t.text) ? targetLabel(t.text) : `"${t.text}"`} ${f < 1 ? "overspends" : "is a winner"}`, detail: `${why} Its bid isn't in the data yet: change it in the Ads console.`, valueMonthly: bidValue(t, f, s) });
  }
  for (const ad of ["sb", "sd"] as const) {
    const xs = rows.filter((t) => t.ad === ad);
    const tot = xs.reduce((x, t) => ({ spend: x.spend + t.spend, sales: x.sales + t.sales, clicks: x.clicks + t.clicks }), { spend: 0, sales: 0, clicks: 0 });
    if (tot.spend < 1) continue;
    const name = ad === "sb" ? "Sponsored Brands" : "Sponsored Display";
    const a = acos(tot);
    findings.push({ severity: a > s.breakevenAcos ? "high" : a <= s.targetAcos ? "win" : "low", title: `${name}: ${$(tot.spend)} spend at ${acosTxt(a)}`, detail: `${tot.clicks} clicks and $${Math.round(tot.sales)} sales over ${s.days} days${a > s.breakevenAcos ? `, above your ${pct(s.breakevenAcos)} break-even` : a <= s.targetAcos ? `, under your ${pct(s.targetAcos)} target` : ""}.`, valueMonthly: a > s.breakevenAcos ? perMonth(tot.spend - tot.sales * s.breakevenAcos, s.days) : 0 });
  }
  return { findings, proposals };
}

// ── 6. Best child ASIN ──────────────────────────────────────────────────────────────────────────────────────────
/**
 * In a variation family, the ad often runs on whichever child was set up first. When the advertised child converts
 * at ≤ 60% of a sibling (30+ clicks each, the sibling with 3+ orders) and spent ≥ $20, swap: add the best child's ad
 * to that ad group and pause the weak one (Undo reverses both). One Y code per ad group.
 */
export function bestChild(ads: ChildAd[], s: ProSettings): ProOut {
  const findings: Finding[] = [], proposals: Proposal[] = [];
  const fam = new Map<string, Map<string, { asin: string; sku?: string; title?: string; clicks: number; orders: number; spend: number; sales: number }>>();
  for (const a of ads) {
    if (!a.parent || a.parent === a.asin) continue;
    const m = fam.get(a.parent) ?? new Map();
    const e = m.get(a.asin) ?? { asin: a.asin, sku: a.sku, title: a.title, clicks: 0, orders: 0, spend: 0, sales: 0 };
    e.clicks += a.clicks; e.orders += a.orders; e.spend += a.spend; e.sales += a.sales; e.sku ??= a.sku; e.title ??= a.title;
    m.set(a.asin, e); fam.set(a.parent, m);
  }
  let n = 0;
  const seen = new Set<string>();
  for (const a of [...ads].sort((x, y) => y.spend - x.spend)) {
    const sibs = a.parent ? fam.get(a.parent) : undefined;
    if (!sibs || sibs.size < 2 || !a.adGroupId || seen.has(a.adGroupId)) continue;
    const me = sibs.get(a.asin)!;
    const best = [...sibs.values()].filter((x) => x.asin !== a.asin && x.clicks >= 30 && x.orders >= 3 && x.sku).sort((x, y) => y.orders / y.clicks - x.orders / x.clicks)[0];
    if (!best || me.clicks < 30 || a.spend < 20) continue;
    const mine = me.orders / me.clicks, theirs = best.orders / best.clicks;
    if (mine > theirs * 0.6) continue;
    seen.add(a.adGroupId);
    const why = `${a.campaign}: the ad shows ${a.asin}${me.title ? ` (${me.title})` : ""}, which turns ${(mine * 100).toFixed(1)}% of ad clicks into orders. Its sibling ${best.asin}${best.title ? ` (${best.title})` : ""} turns ${(theirs * 100).toFixed(1)}%. Same shoppers, better page: advertise ${best.asin} here instead.`;
    const gain = perMonth(Math.max(0, a.clicks * (theirs - mine) * (a.orders ? a.sales / a.orders : 0) * s.breakevenAcos), s.days);
    // The sibling may already run in this ad group: then the job is only to pause the weak ad.
    const had = ads.find((x) => x.adGroupId === a.adGroupId && x.asin === best.asin && x.adId)?.adId;
    if (a.adId && best.sku) {
      proposals.push({ code: `Y${++n}`, kind: "child", campaign: a.campaign, adGroup: "", target: a.asin, matchType: "product", reason: had ? `${why} It already runs in this ad group, so I only pause ${a.asin}.` : why, valueMonthly: gain, undo: had ? `Turn the ${a.asin} ad back on.` : `Turn the ${a.asin} ad back on and pause the ${best.asin} ad.`, ids: { campaignId: a.campaignId, adGroupId: a.adGroupId, adIds: [a.adId] }, swap: { to: best.asin, sku: best.sku, ...(had ? { had } : {}) } });
    } else findings.push({ severity: "medium", title: `Advertise ${best.asin}, not ${a.asin}`, detail: why, valueMonthly: gain });
  }
  return { findings, proposals };
}
