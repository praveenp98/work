/**
 * Per-campaign daily rows and hour-of-day rows for the ad-depth jobs (budget pacer, day-of-week / hourly schedule).
 * Pure helpers; the daily pull (lib/ad-depth.ts) turns DataDoe exports into these shapes.
 *
 * Hourly rows come from DataDoe's amazon_ads_performance_by_campaign_by_hour (Amazon Marketing Stream: needs the AMS
 * Traffic and AMS Conversion datasets switched on in DataDoe). Hours are in the Ads profile's time zone. When that
 * table is off, there are no hourly rows and every job says it works from daily totals.
 */
export interface CampDay {
  date: string; // YYYY-MM-DD
  campaign: string;
  campaignId?: string;
  status?: string;
  /** The daily budget that day (the rule-based budget when a budget rule raised it). */
  budget: number;
  spend: number;
  sales: number;
  orders: number;
  clicks: number;
  /** A budget rule Amazon says applied to this campaign that day (we don't stack rules). */
  ruleId?: string;
}

export interface HourRow { campaignId: string; date: string; hour: number; weekday: number; spend: number; sales: number; orders: number; clicks: number }

export interface Slot { spend: number; sales: number; orders: number; clicks: number }
const slot = (): Slot => ({ spend: 0, sales: 0, orders: 0, clicks: 0 });
const add = (a: Slot, r: Slot) => { a.spend += r.spend; a.sales += r.sales; a.orders += r.orders; a.clicks += r.clicks; };

/** Monday = 1 … Sunday = 7 (DataDoe's weekday numbering), from a YYYY-MM-DD date. */
export const weekdayOf = (date: string) => { const d = new Date(`${date}T12:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
export const WEEKDAY = ["", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export const WEEKDAY_SHORT = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** A day counts as "hit its budget" when spend reached 95% of that day's budget (Amazon stops serving close to it). */
export const CAPPED = 0.95;
export const isCapped = (d: Pick<CampDay, "budget" | "spend">) => d.budget > 0 && d.spend >= d.budget * CAPPED;

/** Account totals by local hour (0–23) and by weekday (1–7), from hourly rows. */
export function hourlyProfile(rows: HourRow[]): { byHour: Slot[]; byWeekday: Slot[]; days: number } {
  const byHour = Array.from({ length: 24 }, slot);
  const byWeekday = Array.from({ length: 8 }, slot);
  const dates = new Set<string>();
  for (const r of rows) {
    if (!(r.hour >= 0 && r.hour <= 23)) continue;
    add(byHour[r.hour], r);
    if (r.weekday >= 1 && r.weekday <= 7) add(byWeekday[r.weekday], r);
    dates.add(r.date);
  }
  return { byHour, byWeekday, days: dates.size };
}

/** Weekday totals from daily rows (all campaigns), for the "day-of-week" view when there's no hourly data. */
export function weekdayProfile(days: { date: string; spend: number; sales: number; orders: number; clicks: number }[]): Slot[] {
  const out = Array.from({ length: 8 }, slot);
  for (const d of days) add(out[weekdayOf(d.date)], d);
  return out;
}

/**
 * The local hour a campaign usually runs out of budget, from hourly spend: on each day it hit its budget, the first
 * hour where the running total reached 95% of that day's budget; the median over those days. Null without hourly rows.
 */
export function outHour(campaignId: string, hours: HourRow[], days: CampDay[]): number | null {
  const budgetOn = new Map(days.filter((d) => d.campaignId === campaignId && isCapped(d)).map((d) => [d.date, d.budget]));
  if (!budgetOn.size) return null;
  const byDate = new Map<string, HourRow[]>();
  for (const h of hours) if (h.campaignId === campaignId && budgetOn.has(h.date)) byDate.set(h.date, [...(byDate.get(h.date) ?? []), h]);
  const outs: number[] = [];
  for (const [date, hs] of byDate) {
    let run = 0;
    const b = budgetOn.get(date)!;
    for (const h of [...hs].sort((a, c) => a.hour - c.hour)) { run += h.spend; if (run >= b * CAPPED) { outs.push(h.hour); break; } }
  }
  if (!outs.length) return null;
  outs.sort((a, b) => a - b);
  return outs[Math.floor((outs.length - 1) / 2)];
}

export const hourText = (h: number) => { const x = ((h % 24) + 24) % 24; return `${x % 12 === 0 ? 12 : x % 12} ${x >= 12 ? "PM" : "AM"}`; };
