import Papa from "papaparse";
import { exportCsv, findSource, type Pull } from "./datadoe-sync";
import { BA_COLS } from "./brand-defense";
import { suggestKeywords } from "./launch";
import { baRelevant, type RankProduct, type Suggested } from "./rules/rank";

/**
 * Data for the "Searches to rank for" job (lib/rules/rank.ts), fetched once a week with the pro tactics. Read-only.
 *  - Brand Analytics Search Terms, last 7 days (2 DataDoe AI tokens). Amazon's report covers every search in the
 *    marketplace, so the file can be big: rows are filtered while parsing and only searches that could describe one
 *    of the seller's products are kept. Needs Brand Registry and Brand Analytics switched on in DataDoe; without it,
 *    nothing is returned and the job simply doesn't appear.
 *  - Amazon's suggested keywords for the top advertised products (AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND, a read
 *    Action: one DataDoe token per product, changes nothing).
 */
export const BA_RANK: Pull = { kind: "inventory", table: "amazon_brand_analytics_search_terms_weekly", query: "brand analytics search terms", days: 7, shape: "latest_by_sku", cols: Object.fromEntries(BA_COLS.map((c) => [c, c])), optional: true };

/** Only the rows of this account whose search could fit one of the products. Pure (exported for tests). */
export function filterBa(csv: string, accountId: string, products: RankProduct[]): Record<string, unknown>[] {
  const fits = baRelevant(products);
  const keep: Record<string, unknown>[] = [];
  Papa.parse<Record<string, unknown>>(csv, {
    header: true, skipEmptyLines: true,
    step: (r) => {
      const row = r.data;
      const seller = String(row.seller_or_vendor_id ?? "");
      if (seller && seller !== accountId) return;
      if (fits(String(row.search_term ?? ""))) keep.push(row);
    },
  });
  return keep;
}

export async function baForRank(accountId: string, products: RankProduct[], now = new Date()): Promise<Record<string, unknown>[]> {
  if (!products.length) return [];
  const src = await findSource(accountId, BA_RANK).catch(() => null);
  if (!src) return []; // Brand Analytics not switched on (or no Brand Registry)
  return filterBa(await exportCsv(accountId, src, BA_RANK, now), accountId, products);
}

export async function suggestionsFor(accountId: string, asins: string[], now = new Date()): Promise<Map<string, Suggested[]>> {
  const out = new Map<string, Suggested[]>();
  const wk = now.toISOString().slice(0, 10);
  for (const asin of asins) {
    const r = await suggestKeywords(accountId, asin, `rocco:rank:${accountId}:${asin}:${wk}`).catch(() => null);
    if (r?.ok && r.keywords.length) out.set(asin.toUpperCase(), r.keywords.map((k) => ({ keyword: k.keyword, exact: k.exact })));
  }
  return out;
}
