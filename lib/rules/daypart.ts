import { targetFor, type ProductGoal } from "./settings";
import { summarize } from "./budget-pacer";
import { hourText, hourlyProfile, isCapped, weekdayOf, weekdayProfile, WEEKDAY, WEEKDAY_SHORT, type CampDay, type HourRow, type Slot } from "./hourly";
import { r2, type BudgetRuleSpec, type Finding, type Proposal } from "./types";

/**
 * Schedule job (Dec 5, ad depth): Amazon's own schedule-based Sponsored Products budget rule, raising the budget on
 * the days (and, with hourly data, the hours) that convert best.
 *  - Without hourly data it's a "day-of-week schedule": weekdays chosen from daily totals.
 *  - With Amazon Marketing Stream hourly data (DataDoe amazon_ads_performance_by_campaign_by_hour) it's a
 *    "day-and-hour schedule": the same days, plus one time window (Amazon allows one per rule).
 * A budget raise only helps a campaign that runs out of budget, so a campaign qualifies only if it's profitable and
 * hit its budget on at least 2 of those best days. Campaigns the budget pacer or the regular budget job already raise
 * are skipped, and so are campaigns that already have a budget rule.
 * Amazon applies the schedule; Rocco creates the rule (AMAZON_ADS_SP_BUDGET_RULES_ADD), attaches it
 * (…_ASSOCIATE) and Undo detaches it (…_REMOVE). Runs 8 weeks, then it's re-checked.
 */
export const DAYPART = { raisePct: 20, weeks: 8, minDayOrders: 3, betterBy: 0.85, maxBestDays: 3, minCappedBestDays: 2, minHourlyDays: 14, minWindowOrders: 5 } as const;

export interface DaypartSettings { targetAcos: number; goals?: ProductGoal[]; monthlyAdBudget?: number }
export interface DaypartView {
  source: "hourly" | "daily";
  byWeekday: Slot[]; // index 1..7
  byHour: Slot[] | null; // 0..23, only with hourly data
  bestDays: number[]; // 1..7
  window: { start: number; end: number } | null; // local hours, end exclusive
  acos: number | null; // overall
  days: number;
  /** Budget pacer check (lib/ad-depth.ts): enabled campaigns checked, and how many ran out of budget on 3+ days. */
  pacer?: { campaigns: number; capped: number; jobs: number };
}

const acosOf = (s: Slot) => (s.sales > 0 ? s.spend / s.sales : Infinity);
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
const sum = (xs: Slot[]) => xs.reduce((a, s) => ({ spend: a.spend + s.spend, sales: a.sales + s.sales, orders: a.orders + s.orders, clicks: a.clicks + s.clicks }), { spend: 0, sales: 0, orders: 0, clicks: 0 });

/** Weekdays that convert clearly better than the account (and under target). 0 days, or 4+, = no day pattern. */
export function bestWeekdays(byWeekday: Slot[], target: number): number[] {
  const all = acosOf(sum(byWeekday.slice(1)));
  if (!Number.isFinite(all)) return [];
  const line = Math.min(target, all * DAYPART.betterBy);
  const good = [1, 2, 3, 4, 5, 6, 7].filter((d) => byWeekday[d].orders >= DAYPART.minDayOrders && acosOf(byWeekday[d]) <= line).sort((a, b) => acosOf(byWeekday[a]) - acosOf(byWeekday[b]));
  return good.length > DAYPART.maxBestDays ? [] : good.sort((a, b) => a - b);
}

/**
 * The 3–12 hour window whose ACoS is clearly better than the day's (and under target) and that earns the most at the
 * target (sales × target − spend): a weak hour lowers that score, so the window stays tight around the hours that convert.
 */
export function bestWindow(byHour: Slot[], target: number): { start: number; end: number } | null {
  const all = acosOf(sum(byHour));
  if (!Number.isFinite(all)) return null;
  const line = Math.min(target, all * DAYPART.betterBy);
  let best: { start: number; end: number; score: number } | null = null;
  for (let len = 3; len <= 12; len++) {
    for (let s = 0; s + len <= 24; s++) {
      const w = sum(byHour.slice(s, s + len));
      if (w.orders < DAYPART.minWindowOrders || acosOf(w) > line) continue;
      const score = w.sales * target - w.spend;
      if (!best || score > best.score) best = { start: s, end: s + len, score };
    }
  }
  return best ? { start: best.start, end: best.end } : null;
}

const listDays = (ds: number[]) => ds.map((d) => WEEKDAY_SHORT[d]).join(", ").replace(/, ([^,]+)$/, " and $1");
const hh = (h: number) => (h >= 24 ? "23:59:59" : `${String(h).padStart(2, "0")}:00:00`);

/**
 * @param accountDays account daily totals by date (longer history when available), for choosing weekdays without
 *   hourly data. Falls back to the campaign rows.
 */
export function analyzeDaypart(days: CampDay[], s: DaypartSettings, o: { hours?: HourRow[]; accountDays?: { date: string; spend: number; sales: number; orders: number; clicks: number }[]; skip?: Set<string>; now?: Date; period?: number } = {}): { proposals: Proposal[]; findings: Finding[]; view: DaypartView } {
  const now = o.now ?? new Date();
  const prof = o.hours?.length ? hourlyProfile(o.hours) : null;
  const hourly = !!prof && prof.days >= DAYPART.minHourlyDays;
  const acct = o.accountDays?.length ? o.accountDays : Object.values(days.reduce((m, d) => { const x = (m[d.date] ??= { date: d.date, spend: 0, sales: 0, orders: 0, clicks: 0 }); x.spend += d.spend; x.sales += d.sales; x.orders += d.orders; x.clicks += d.clicks; return m; }, {} as Record<string, { date: string; spend: number; sales: number; orders: number; clicks: number }>));
  const byWeekday = hourly ? prof!.byWeekday : weekdayProfile(acct);
  const best = bestWeekdays(byWeekday, s.targetAcos);
  const window = hourly ? bestWindow(prof!.byHour, s.targetAcos) : null;
  const overall = sum(byWeekday.slice(1));
  const view: DaypartView = { source: hourly ? "hourly" : "daily", byWeekday, byHour: prof ? prof.byHour : null, bestDays: best, window, acos: overall.sales > 0 ? overall.spend / overall.sales : null, days: hourly ? prof!.days : new Set(acct.map((d) => d.date)).size };
  const proposals: Proposal[] = [];
  const findings: Finding[] = [];
  if (!best.length) return { proposals, findings, view };

  const inBest = sum(best.map((d) => byWeekday[d]));
  const rest = sum([1, 2, 3, 4, 5, 6, 7].filter((d) => !best.includes(d)).map((d) => byWeekday[d]));
  const period = o.period ?? Math.max(1, new Set(days.map((d) => d.date)).size);
  const cap = s.monthlyAdBudget && s.monthlyAdBudget > 0 ? s.monthlyAdBudget / 30.4 : Infinity;
  let daily = summarize(days).filter((c) => c.enabled).reduce((t, c) => t + c.budget, 0);
  const start = new Date(now.getTime() + 86_400_000);
  const end = new Date(start.getTime() + (DAYPART.weeks * 7 - 1) * 86_400_000);
  let n = 0;
  for (const c of summarize(days)) {
    if (!c.enabled || c.hasRule || !(c.budget >= 1) || (o.skip && (o.skip.has(c.campaignId ?? "") || o.skip.has(c.campaign)))) continue;
    const target = targetFor(s, c.campaign);
    if (!(c.acos <= target)) continue;
    const cappedBest = c.cappedDates.filter((d) => best.includes(weekdayOf(d)));
    if (cappedBest.length < DAYPART.minCappedBestDays) continue;
    const added = c.budget * (DAYPART.raisePct / 100) * (best.length / 7);
    if (daily + added > cap) {
      findings.push({ severity: "low", title: `${c.campaign}: a ${listDays(best)} budget boost would pass your ad budget limit`, detail: `It hit its budget on ${cappedBest.length} of those days. Raise the monthly limit in your strategy if you want it.`, valueMonthly: 0 });
      continue;
    }
    daily += added;
    const extraSales = r2((c.budget * (DAYPART.raisePct / 100) * cappedBest.length * (30 / period)) / c.acos);
    const rule: BudgetRuleSpec = {
      name: `Rocco +${DAYPART.raisePct}% ${best.map((d) => WEEKDAY_SHORT[d]).join("/")}${window ? ` ${window.start}-${window.end}h` : ""} - ${c.campaign}`.slice(0, 120),
      raisePct: DAYPART.raisePct, startDate: ymd(start), endDate: ymd(end), days: best.map((d) => WEEKDAY[d]) as BudgetRuleSpec["days"],
      ...(window ? { hours: { start: hh(window.start), end: hh(window.end) } } : {}),
    };
    const when = window ? ` from ${hourText(window.start)} to ${hourText(window.end)}` : "";
    const src = hourly ? `Amazon's hourly data, last ${view.days} days` : `daily totals, last ${view.days} days; I can't see hours without Amazon's hourly data`;
    n++;
    proposals.push({
      code: `D${n}`, kind: "daypart", campaign: c.campaign, adGroup: "", target: c.campaign, current: c.budget, proposed: r2(c.budget * (1 + DAYPART.raisePct / 100)),
      reason: `Your ads convert best on ${listDays(best)}: ${Math.round(acosOf(inBest) * 100)}% ACoS vs ${Number.isFinite(acosOf(rest)) ? `${Math.round(acosOf(rest) * 100)}%` : "no sales"} the other days (${src}). This campaign runs at ${Math.round(c.acos * 100)}% ACoS (target ${Math.round(target * 100)}%) and hit its budget on ${cappedBest.length} of those days. Add an Amazon budget rule: +${DAYPART.raisePct}% budget on ${listDays(best)}${when}, for ${DAYPART.weeks} weeks. Amazon applies the schedule.`,
      valueMonthly: extraSales, ids: c.campaignId ? { campaignId: c.campaignId } : undefined, rule,
      before: { spendPerDay: r2(c.spend / period), salesPerDay: r2(c.sales / period), clicksPerDay: r2(c.clicks / period), ordersPerDay: r2(c.orders / period), acos: c.sales > 0 ? r2(c.spend / c.sales) : -1 },
      undo: `Remove the budget rule "${rule.name}" from ${c.campaign} (Campaign Manager → campaign → Budget rules).`,
    });
  }
  return { proposals, findings, view };
}

/** "Day-of-week schedule" or "Day-and-hour schedule": the UI never claims hours it doesn't have. */
export const scheduleLabel = (source: "hourly" | "daily") => (source === "hourly" ? "Day-and-hour schedule" : "Day-of-week schedule");
export { isCapped };
