import { findColumns, headerRowWith } from "./columns";
import { toDate, toNumber } from "./normalize";

/** Sponsored Products campaign report broken down by placement. */
export type PlacementName = "top" | "rest" | "product" | "other";
export interface PlacementRow {
  campaign: string; campaignId?: string; placement: PlacementName; raw: string; clicks: number; spend: number; sales: number; orders: number;
  /** The campaign's current bid adjustment for this placement (%), when the data carries it (the daily pull joins it in). */
  adjustment?: number;
  /** All of this campaign's current placement adjustments (%), when known: an update sends the whole list back. */
  adjustments?: Partial<Record<PlacementName, number>>;
}

const SPEC = {
  campaign: ["campaign name", "campaign"],
  campaignId: ["campaign id"],
  placement: ["placement", "placement type", "placement classification", "campaign placement"],
  clicks: ["clicks"],
  spend: ["spend", "cost", "total cost"],
  sales: ["7 day total sales", "14 day total sales", "total sales", "sales 7d", "sales 14d", "sales"],
  orders: ["7 day total orders", "14 day total orders", "total orders", "purchases 7d", "purchases 14d", "orders", "purchases"],
  date: ["date"],
  start: ["start date"],
  end: ["end date"],
  top: ["top of search adjustment (%)"],
  product: ["product pages adjustment (%)"],
  rest: ["rest of search adjustment (%)"],
};

export function placementOf(raw: string): PlacementName {
  const s = raw.toLowerCase();
  if (s.includes("top of search")) return "top";
  if (s.includes("rest of search")) return "rest";
  if (s.includes("detail page") || s.includes("product page")) return "product";
  return "other";
}

export function isPlacementReport(table: unknown[][]) {
  return headerRowWith(table, SPEC, ["campaign", "placement", "spend"]) >= 0;
}

export function parsePlacementReport(table: unknown[][]): PlacementRow[] {
  return parsePlacementTable(table).rows;
}

/** Rows plus the number of days the report covers (null when it has no dates: then no $ estimate). */
export function parsePlacementTable(table: unknown[][]): { rows: PlacementRow[]; days: number | null } {
  const hi = headerRowWith(table, SPEC, ["campaign", "placement", "spend"]);
  if (hi < 0) throw new Error("Not a placement report (needs Campaign Name, Placement and Spend).");
  const c = findColumns(table[hi], SPEC);
  const g = (r: unknown[], i?: number) => (i === undefined ? undefined : r[i]);
  const pct = (r: unknown[], i?: number) => { const v = g(r, i); return v === undefined || String(v).trim() === "" ? undefined : toNumber(v); };
  const span = { min: Infinity, max: -Infinity };
  const dates = new Set<string>();
  const rows = table.slice(hi + 1).filter((r) => String(g(r, c.campaign) ?? "").trim()).map((r) => {
    const raw = String(g(r, c.placement) ?? "").trim();
    const placement = placementOf(raw);
    for (const d of [toDate(g(r, c.start)), toDate(g(r, c.end))]) if (d) { span.min = Math.min(span.min, d.getTime()); span.max = Math.max(span.max, d.getTime()); }
    const day = toDate(g(r, c.date));
    if (day) dates.add(day.toISOString().slice(0, 10));
    const adj = { top: pct(r, c.top), product: pct(r, c.product), rest: pct(r, c.rest) };
    const known = Object.values(adj).some((v) => v !== undefined);
    return {
      campaign: String(g(r, c.campaign)).trim(), campaignId: String(g(r, c.campaignId) ?? "").trim() || undefined, placement, raw,
      clicks: toNumber(g(r, c.clicks)), spend: toNumber(g(r, c.spend)), sales: toNumber(g(r, c.sales)), orders: toNumber(g(r, c.orders)),
      ...(known ? { adjustments: { top: adj.top ?? 0, product: adj.product ?? 0, rest: adj.rest ?? 0 }, adjustment: placement === "other" ? undefined : adj[placement] ?? 0 } : {}),
    } as PlacementRow;
  });
  // The report's own period first (days with no clicks have no rows), else the distinct dates seen.
  const days = Number.isFinite(span.min) ? Math.max(1, Math.round((span.max - span.min) / 86400000) + 1) : dates.size || null;
  return { rows, days };
}
