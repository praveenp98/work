/**
 * Brand defense from Amazon Brand Analytics (DataDoe amazon_brand_analytics_search_terms_weekly: per search term, the
 * top 3 clicked ASINs with click share and conversion share; Brand Registry accounts only). For searches that contain
 * the brand's own name, how much of the clicks and sales go to other brands' ASINs, and what to do about it.
 * Pure.
 */
export const BA_COLS = ["date", "search_term", "search_frequency_rank", "clicked_asin", "clicked_item_name", "click_share_rank", "click_share", "conversion_share"] as const;

export interface DefenseRow { term: string; rank: number; ownClick: number; ownConv: number; rivals: { asin: string; name: string; click: number; conv: number }[]; action: string }

const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/[%,\s]/g, "")); return Number.isFinite(x) ? (x > 1 ? x / 100 : x) : 0; };
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export function brandDefense(rows: Record<string, unknown>[], ownAsins: Set<string>, brandTerms: string[]): { rows: DefenseRow[]; leak: number } {
  const brands = brandTerms.map(norm).filter((b) => b.length >= 3);
  if (!brands.length) return { rows: [], leak: 0 };
  const latest = rows.reduce((m, r) => (String(r.date ?? "") > m ? String(r.date ?? "") : m), "");
  const byTerm = new Map<string, { rank: number; items: { asin: string; name: string; click: number; conv: number }[] }>();
  for (const r of rows) {
    if (String(r.date ?? "") !== latest) continue;
    const term = norm(String(r.search_term ?? ""));
    if (!brands.some((b) => ` ${term} `.includes(` ${b} `))) continue;
    const e = byTerm.get(term) ?? { rank: Number(r.search_frequency_rank) || 0, items: [] };
    e.items.push({ asin: String(r.clicked_asin ?? "").trim(), name: String(r.clicked_item_name ?? "").slice(0, 80), click: n(r.click_share), conv: n(r.conversion_share) });
    byTerm.set(term, e);
  }
  const out: DefenseRow[] = [];
  for (const [term, e] of byTerm) {
    const own = e.items.filter((i) => ownAsins.has(i.asin)), rivals = e.items.filter((i) => !ownAsins.has(i.asin) && i.asin);
    const ownClick = own.reduce((t, i) => t + i.click, 0), ownConv = own.reduce((t, i) => t + i.conv, 0);
    const rivalConv = rivals.reduce((t, i) => t + i.conv, 0);
    if (!rivals.length) continue;
    const action = rivalConv >= 0.2
      ? `Other brands take ${Math.round(rivalConv * 100)}% of sales on your own name: run a branded exact campaign on "${term}" and a Sponsored Brands ad, and target the rival ASINs with product targeting.`
      : `Rivals show up on your name: keep a branded exact campaign on "${term}" at top of search.`;
    out.push({ term, rank: e.rank, ownClick, ownConv, rivals: rivals.sort((a, b) => b.conv - a.conv), action });
  }
  out.sort((a, b) => b.rivals.reduce((t, i) => t + i.conv, 0) - a.rivals.reduce((t, i) => t + i.conv, 0));
  return { rows: out.slice(0, 30), leak: out.reduce((t, r) => t + r.rivals.reduce((x, i) => x + i.conv, 0), 0) / Math.max(1, out.length) };
}
