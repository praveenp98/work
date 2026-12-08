import { addDays, totals, type Daily, type Totals } from "./daily";

/**
 * Analytics trends from the stored daily numbers (lib/daily.ts), not from per-check 30-day snapshots (those barely
 * move from one day to the next, so every line looked flat). Pure; tested in lib/trends.test.ts.
 */
export type Range = 30 | 90 | 180 | 365;
export const RANGES: Range[] = [30, 90, 180, 365];
export const asRange = (v?: string): Range => (RANGES.includes(Number(v) as Range) ? (Number(v) as Range) : 90);

/** Days per point: daily for 30 days, weekly for 90 and 180, two-weekly for a year. */
export const bucketDays = (r: Range) => (r === 30 ? 1 : r === 365 ? 14 : 7);

/**
 * The window ends `lag` days before the newest stored day (Amazon restates the last day or two as orders ship), so the
 * last point isn't a fake dip.
 */
export function windowOf(daily: Daily, r: Range, lag = 2): { from: string; to: string } | null {
  const days = Object.keys(daily).sort();
  if (!days.length) return null;
  const to = addDays(days.at(-1)!, -lag);
  return { from: addDays(to, -(r - 1)), to };
}

export interface Bucket { x: string; to: string; t: Totals }

/** Split [from, to] into buckets of `size` days (the first one may be short), each with its totals. */
export function buckets(daily: Daily, from: string, to: string, size: number): Bucket[] {
  const out: Bucket[] = [];
  for (let end = to; end >= from; end = addDays(end, -size)) {
    const start = addDays(end, -(size - 1)) < from ? from : addDays(end, -(size - 1));
    const t = totals(daily, start, end);
    if (t.days) out.unshift({ x: start, to: end, t });
  }
  // A short first bucket skews ratios and sums; drop it when there are enough full ones.
  if (out.length > 3 && out[0].t.days < size) out.shift();
  return out;
}

/** A ratio series that skips buckets where the ratio isn't defined (no sessions, no ad sales…). */
export function ratioPoints(bs: Bucket[], f: (t: Totals) => number | null, scale = 100) {
  return bs.flatMap((b) => { const v = f(b.t); return v === null || !Number.isFinite(v) ? [] : [{ x: b.x, y: v * scale }]; });
}
export const sumPoints = (bs: Bucket[], f: (t: Totals) => number) => bs.map((b) => ({ x: b.x, y: f(b.t) }));

/** Share of sales that didn't come from ads (organic), as a fraction; null without sales. */
export const organicShare = (t: Totals) => (t.sales > 0 ? Math.max(0, t.sales - t.adSales) / t.sales : null);
export const ctr = (t: Totals) => (t.impressions > 0 ? t.clicks / t.impressions : null);
