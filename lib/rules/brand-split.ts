/**
 * Branded vs non-branded score (Dec 5, ad depth). Splits search-term spend, sales and orders into searches that
 * contain the seller's brand (the account name, e.g. "Habit Nest US" → "habit nest" / "habitnest", plus any extra
 * brand names in BrandSettings.brandTerms) and everything else. Branded searches are shoppers who already know you:
 * cheap, but not growth. The real growth is the share of ad sales from non-branded searches.
 * Pure; the same brand phrases protect brand terms from negatives and bid cuts (lib/analyze.ts).
 */

/** "Habit Nest US" → ["habit nest", "habitnest"]: brand phrases without the marketplace suffix. */
export function brandPhrases(names: string[]): string[] {
  const out = new Set<string>();
  for (const n of names) {
    const p = n.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\b(us|usa|uk|ca|de|fr|it|es|mx|jp|au|in|ae|sa|nl|se|pl|be|br|sg|tr|eg|ie)\b\s*$/, "").replace(/\s+/g, " ").trim();
    if (p.length < 3) continue;
    out.add(p);
    if (p.includes(" ")) out.add(p.replace(/ /g, ""));
  }
  return [...out];
}

export const isBrandText = (text: string, brands: string[]) => {
  const t = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ")} `;
  return brands.some((b) => t.includes(` ${b} `) || t.includes(` ${b}`));
};

export interface Lane { spend: number; sales: number; orders: number; clicks: number; terms: number }
export interface BrandSplit {
  /** The phrases used (shown on the card so the seller can see what counts as "branded"). */
  phrases: string[];
  branded: Lane;
  nonBranded: Lane;
  /** ACoS per lane as a fraction, null with no sales. */
  brandedAcos: number | null;
  nonBrandedAcos: number | null;
  /** Share of ad sales from non-branded searches (0..1), null with no ad sales. */
  nonBrandedShare: number | null;
}

const lane = (): Lane => ({ spend: 0, sales: 0, orders: 0, clicks: 0, terms: 0 });
const r2 = (n: number) => Math.round(n * 100) / 100;

export function brandSplit(rows: { searchTerm: string; spend: number; sales: number; orders: number; clicks: number }[], brandNames: string[]): BrandSplit {
  const phrases = brandPhrases(brandNames);
  const b = lane(), n = lane();
  const seen = { b: new Set<string>(), n: new Set<string>() };
  for (const r of rows) {
    const isB = phrases.length > 0 && isBrandText(r.searchTerm, phrases);
    const L = isB ? b : n;
    L.spend += r.spend; L.sales += r.sales; L.orders += r.orders; L.clicks += r.clicks;
    (isB ? seen.b : seen.n).add(r.searchTerm.toLowerCase());
  }
  b.terms = seen.b.size; n.terms = seen.n.size;
  for (const L of [b, n]) { L.spend = r2(L.spend); L.sales = r2(L.sales); }
  const sales = b.sales + n.sales;
  return {
    phrases, branded: b, nonBranded: n,
    brandedAcos: b.sales > 0 ? b.spend / b.sales : null,
    nonBrandedAcos: n.sales > 0 ? n.spend / n.sales : null,
    nonBrandedShare: sales > 0 ? n.sales / sales : null,
  };
}

/** Flat numbers for a snapshot's stats (so the dashboard card and trends read them like any other stat). */
export function splitStats(s: BrandSplit): Record<string, number | string> {
  return {
    brandPhrases: s.phrases.join(", "),
    brandedSpend: s.branded.spend, brandedSales: s.branded.sales, brandedOrders: s.branded.orders, brandedTerms: s.branded.terms,
    nonBrandedSpend: s.nonBranded.spend, nonBrandedSales: s.nonBranded.sales, nonBrandedOrders: s.nonBranded.orders, nonBrandedTerms: s.nonBranded.terms,
  };
}

/** Back from stats (dashboard). Null when the snapshot is older than this feature or nothing was split. */
export function splitFromStats(st: Record<string, number | string> | undefined): BrandSplit | null {
  if (!st || st.nonBrandedSpend === undefined) return null;
  const L = (p: "branded" | "nonBranded"): Lane => ({ spend: Number(st[`${p}Spend`]) || 0, sales: Number(st[`${p}Sales`]) || 0, orders: Number(st[`${p}Orders`]) || 0, clicks: 0, terms: Number(st[`${p}Terms`]) || 0 });
  const b = L("branded"), n = L("nonBranded");
  const sales = b.sales + n.sales;
  return { phrases: String(st.brandPhrases ?? "").split(", ").filter(Boolean), branded: b, nonBranded: n, brandedAcos: b.sales > 0 ? b.spend / b.sales : null, nonBrandedAcos: n.sales > 0 ? n.spend / n.sales : null, nonBrandedShare: sales > 0 ? n.sales / sales : null };
}
