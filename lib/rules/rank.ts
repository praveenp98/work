import { r2, type Finding, type Proposal } from "./types";

/**
 * Keywords to rank for (Dec 13): two new-campaign jobs that find searches the seller doesn't bid on yet.
 *   R codes  rankSearches      Brand Analytics Search Terms: popular Amazon searches that describe one of your products,
 *                              where other sellers' products take the clicks and you don't target the search yet.
 *   K codes  untestedKeywords  Amazon's own suggested keywords for a product that already has ads, minus every
 *                              keyword you already bid on: searches Amazon thinks fit, that you've never tested.
 * Both become kind "rank": approving creates one Sponsored Products campaign ("Rocco - Rank - date") with one ad group
 * per product, each search an exact keyword at the bid shown (lib/pro-apply.ts createRankCampaign). Undo pauses it.
 * Pure. Ranking (organic) follows sales velocity on a search; the exact campaign buys that velocity at a capped bid,
 * and the normal jobs judge it like any other keyword after two weeks.
 */

/** A product of yours that can be advertised. */
export interface RankProduct { asin: string; sku: string; title?: string; sales: number }

/** One Brand Analytics row: a search and one of its top 3 clicked products that week. */
export interface BaRow { term: string; rank: number; asin: string; name: string; click: number; conv: number; date: string }

/** A keyword Amazon suggests for one ASIN (lib/launch.ts parseSuggestions), with the exact bid in dollars. */
export interface Suggested { keyword: string; exact: number }

export interface RankSettings {
  /** Your brand names: searches with them are brand defense's job, not this one. */
  brands?: string[];
  /** Keywords you already bid on (any match type, any campaign), lower-case. */
  targeted: Set<string>;
  /** Median cost per click on your exact keywords, for a starting bid when Amazon gives none. */
  cpc?: number;
}

export const RANK = { max: 10, perProduct: 5, minBid: 0.3, maxBid: 2.5, defaultBid: 0.75, budgetPer: 5, minBudget: 10, maxBudget: 50, maxFrequencyRank: 250_000 } as const;

const STOP = new Set(["the", "and", "for", "with", "from", "that", "this", "your", "you", "set", "pack", "pcs", "piece", "pieces", "inch", "inches", "size", "new", "best", "men", "women", "kids", "adult", "adults"]);
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/** Words that carry meaning (3+ letters, not filler); plural "s" folded so "journals" matches "journal". */
export const words = (t: string) => norm(t).split(" ").filter((w) => w.length >= 3 && !STOP.has(w)).map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
const clampBid = (n: number) => r2(Math.min(RANK.maxBid, Math.max(RANK.minBid, n)));
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/[%,\s]/g, "")); return Number.isFinite(x) ? (x > 1 ? x / 100 : x) : 0; };

/** Brand Analytics export rows (lib/brand-defense.ts BA_COLS) → typed rows. */
export function baRows(rows: Record<string, unknown>[]): BaRow[] {
  return rows.map((r) => ({ term: norm(String(r.search_term ?? "")), rank: Number(r.search_frequency_rank) || 0, asin: String(r.clicked_asin ?? "").trim().toUpperCase(), name: String(r.clicked_item_name ?? "").slice(0, 80), click: n(r.click_share), conv: n(r.conversion_share), date: String(r.date ?? "") })).filter((r) => r.term && r.rank > 0);
}

/**
 * The product a search describes: every meaningful word of the search (at least 2) is in the product's title.
 * Strict on purpose: "habit tracker journal" fits a habit tracker journal; "journal" alone, or a search with another
 * brand's name in it, fits nothing. Ties go to the product that sells more.
 */
export function productFor(term: string, products: RankProduct[]): RankProduct | null {
  const w = [...new Set(words(term))];
  if (w.length < 2) return null;
  const fits = products.filter((p) => { const t = new Set(words(p.title ?? "")); return w.every((x) => t.has(x)); });
  return fits.sort((a, b) => b.sales - a.sales)[0] ?? null;
}

const isBrand = (term: string, brands: string[] = []) => brands.map(norm).filter((b) => b.length >= 3).some((b) => ` ${term} `.includes(` ${b} `));

/**
 * R codes: from the latest Brand Analytics week, searches that describe one of your products, where you're not the
 * #1 clicked product and don't bid on the search yet. Most-searched first (lower search frequency rank = more searches).
 * Cheap filter to use while parsing a big export: `baRelevant` keeps only rows whose search could fit a product.
 */
export function rankSearches(rows: BaRow[], products: RankProduct[], s: RankSettings): { findings: Finding[]; proposals: Proposal[] } {
  const own = new Set(products.map((p) => p.asin.toUpperCase()));
  const latest = rows.reduce((m, r) => (r.date > m ? r.date : m), "");
  const byTerm = new Map<string, BaRow[]>();
  for (const r of rows) if (r.date === latest && r.rank <= RANK.maxFrequencyRank) byTerm.set(r.term, [...(byTerm.get(r.term) ?? []), r]);
  const picks: { term: string; rank: number; p: RankProduct; top: BaRow[]; yours?: number }[] = [];
  for (const [term, top] of byTerm) {
    if (s.targeted.has(term) || isBrand(term, s.brands)) continue;
    const p = productFor(term, products);
    if (!p) continue;
    const sorted = [...top].sort((a, b) => b.click - a.click);
    const yourPos = sorted.findIndex((r) => own.has(r.asin));
    if (yourPos === 0) continue; // you already get the most clicks on it
    picks.push({ term, rank: top[0].rank, p, top: sorted, ...(yourPos > 0 ? { yours: yourPos + 1 } : {}) });
  }
  picks.sort((a, b) => a.rank - b.rank);
  const bid = clampBid((s.cpc ?? RANK.defaultBid) * 1.1);
  const perProduct = new Map<string, number>();
  const proposals: Proposal[] = [];
  for (const x of picks) {
    if (proposals.length >= RANK.max) break;
    const k = (perProduct.get(x.p.asin) ?? 0) + 1;
    if (k > RANK.perProduct) continue;
    perProduct.set(x.p.asin, k);
    const rivals = x.top.filter((r) => !own.has(r.asin)).slice(0, 3);
    const share = Math.round(rivals.reduce((t, r) => t + r.conv, 0) * 100);
    proposals.push({
      code: `R${proposals.length + 1}`, kind: "rank", campaign: "Rocco - Rank", adGroup: x.p.title ? x.p.title.slice(0, 40) : x.p.sku, target: x.term, matchType: "exact", proposed: bid,
      reason: `Search frequency rank ${x.rank.toLocaleString("en-US")} on Amazon (lower = more searches), and it describes ${x.p.title ? x.p.title.slice(0, 50) : x.p.asin}. ${x.yours ? `You're #${x.yours} in clicks; ` : "You're not in the top 3 clicked products; "}${rivals.length ? `${rivals.map((r) => r.asin).join(", ")} take${rivals.length === 1 ? "s" : ""} ${share}% of its sales` : "others take its sales"}. You don't bid on it yet.`,
      valueMonthly: 0, undo: "Pause the Rocco - Rank campaign.", skus: [x.p.sku], asin: x.p.asin, source: "brand_analytics",
    });
  }
  const findings: Finding[] = proposals.length ? [{ severity: "medium", title: `${proposals.length} popular search${proposals.length === 1 ? "" : "es"} that fit your products, and you don't bid on them`, detail: `From Amazon Brand Analytics (latest week). Most searched: "${proposals[0].target}".`, valueMonthly: 0 }] : [];
  return { findings, proposals };
}

/** Quick check while parsing a big Brand Analytics export: could this search fit any product? */
export function baRelevant(products: RankProduct[]): (term: string) => boolean {
  const vocab = new Set(products.flatMap((p) => words(p.title ?? "")));
  return (term: string) => { const w = words(term); return w.length >= 2 && w.every((x) => vocab.has(x)); };
}

/**
 * K codes: Amazon's suggested keywords for each product (best first), minus everything you already bid on and the
 * searches the R job already picked. Up to RANK.perProduct per product, at Amazon's suggested exact bid (capped).
 */
export function untestedKeywords(suggested: Map<string, Suggested[]>, products: RankProduct[], s: RankSettings & { taken?: Set<string>; start?: number }): Proposal[] {
  const out: Proposal[] = [];
  const taken = new Set(s.taken ?? []);
  for (const p of products) {
    const list = suggested.get(p.asin.toUpperCase()) ?? suggested.get(p.asin) ?? [];
    let k = 0;
    for (const x of list) {
      const term = norm(x.keyword);
      if (!term || s.targeted.has(term) || taken.has(term) || isBrand(term, s.brands)) continue;
      if (++k > RANK.perProduct) break;
      taken.add(term);
      out.push({
        code: `K${(s.start ?? 0) + out.length + 1}`, kind: "rank", campaign: "Rocco - Rank", adGroup: p.title ? p.title.slice(0, 40) : p.sku, target: term, matchType: "exact", proposed: clampBid(x.exact || s.cpc || RANK.defaultBid),
        reason: `Amazon suggests "${term}" for ${p.title ? p.title.slice(0, 50) : p.asin} (#${list.indexOf(x) + 1} of its suggestions) and none of your campaigns bid on it yet. Bid = Amazon's suggested exact bid, capped at $${RANK.maxBid.toFixed(2)}.`,
        valueMonthly: 0, undo: "Pause the Rocco - Rank campaign.", skus: [p.sku], asin: p.asin, source: "amazon_suggested",
      });
    }
  }
  return out.slice(0, RANK.max);
}

/** Median cost per click over exact keywords with clicks (undefined with too little data). */
export function medianCpc(rows: { matchType?: string; clicks: number; spend: number; ad: string }[]): number | undefined {
  const c = rows.filter((t) => t.ad === "sp" && t.matchType === "EXACT" && t.clicks >= 5 && t.spend > 0).map((t) => t.spend / t.clicks).sort((a, b) => a - b);
  return c.length >= 3 ? r2(c[Math.floor(c.length / 2)]) : undefined;
}

/** Daily budget for a rank campaign: $5 a search, $10–50. */
export const rankBudget = (count: number) => Math.min(RANK.maxBudget, Math.max(RANK.minBudget, Math.round(count * RANK.budgetPer)));
