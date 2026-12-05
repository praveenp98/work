import { targetFor, type ProductGoal } from "./settings";
import { hourText, isCapped, outHour, type CampDay, type HourRow } from "./hourly";
import { r2, type Finding, type Metrics, type Proposal } from "./types";

/**
 * Budget-capped pacing (Dec 5, ad depth). A campaign that hits its daily budget stops showing for the rest of that
 * day; when it does that while under target ACoS, those are lost sales. From daily totals (DataDoe's campaign table,
 * refreshed 2am / 8am / 1pm / 4pm): count the days spend reached 95% of the day's budget. Honest about what it is:
 * daily totals say THAT it ran out, not WHEN. With Amazon Marketing Stream hourly data the reason adds the usual
 * run-out hour; without it, it says so.
 *
 * Qualifies: enabled, hit its budget on ≥ 3 days and ≥ 25% of the days it ran, ACoS at or under its target (product
 * goals count), ≥ 3 orders, average budget use under 90% (at 90%+ the regular budget job already raises it, so the
 * two never propose the same campaign), and no budget rule already on it.
 * Change: daily budget +30% at most, inside the owner's monthly ad budget limit (AMAZON_ADS_CAMPAIGNS_UPDATE, undo
 * puts the old budget back). $ estimate: the extra budget, spent only on days like the capped ones, at the campaign's
 * own ACoS = more sales per month (est.).
 */
export const PACER = { minCappedDays: 3, minCappedShare: 0.25, maxRaise: 0.3, minOrders: 3, regularJobUtil: 0.9 } as const;

export interface PacerSettings { targetAcos: number; goals?: ProductGoal[]; monthlyAdBudget?: number }
export interface CampSummary { campaign: string; campaignId?: string; budget: number; days: number; capped: number; spend: number; sales: number; orders: number; clicks: number; util: number; acos: number; enabled: boolean; hasRule: boolean; cappedDates: string[] }

/** One line per campaign from its daily rows (budget = the latest day's). */
export function summarize(days: CampDay[]): CampSummary[] {
  const by = new Map<string, CampDay[]>();
  for (const d of days) { const k = d.campaignId || d.campaign; by.set(k, [...(by.get(k) ?? []), d]); }
  return [...by.values()].map((ds) => {
    const sorted = [...ds].sort((a, b) => a.date.localeCompare(b.date));
    const last = sorted.at(-1)!;
    const active = sorted.filter((d) => d.budget > 0 && d.spend > 0);
    const t = sorted.reduce((a, d) => ({ spend: a.spend + d.spend, sales: a.sales + d.sales, orders: a.orders + d.orders, clicks: a.clicks + d.clicks }), { spend: 0, sales: 0, orders: 0, clicks: 0 });
    const util = active.length ? active.reduce((a, d) => a + d.spend / d.budget, 0) / active.length : 0;
    const cappedDates = active.filter(isCapped).map((d) => d.date);
    return {
      campaign: last.campaign, campaignId: last.campaignId, budget: last.budget, days: active.length, capped: cappedDates.length, ...t, util,
      acos: t.sales > 0 ? t.spend / t.sales : Infinity, enabled: !last.status || /enabled|delivering|running/i.test(last.status),
      hasRule: sorted.slice(-7).some((d) => !!d.ruleId), cappedDates,
    };
  });
}

const before = (c: CampSummary, period: number): Metrics => ({ spendPerDay: r2(c.spend / period), salesPerDay: r2(c.sales / period), clicksPerDay: r2(c.clicks / period), ordersPerDay: r2(c.orders / period), acos: c.sales > 0 ? r2(c.spend / c.sales) : -1 });

export function analyzePacing(days: CampDay[], s: PacerSettings, o: { hours?: HourRow[]; period?: number } = {}): { proposals: Proposal[]; findings: Finding[] } {
  const camps = summarize(days);
  const period = o.period ?? Math.max(1, new Set(days.map((d) => d.date)).size);
  const proposals: Proposal[] = [];
  const findings: Finding[] = [];
  let daily = camps.filter((c) => c.enabled).reduce((t, c) => t + c.budget, 0);
  const cap = s.monthlyAdBudget && s.monthlyAdBudget > 0 ? s.monthlyAdBudget / 30.4 : Infinity;
  let n = 0;
  for (const c of [...camps].sort((a, b) => b.capped - a.capped || b.sales - a.sales)) {
    if (!c.enabled || c.hasRule || !(c.budget >= 1)) continue;
    if (c.capped < PACER.minCappedDays || c.capped / Math.max(1, c.days) < PACER.minCappedShare) continue;
    if (c.util >= PACER.regularJobUtil || c.orders < PACER.minOrders) continue;
    const target = targetFor(s, c.campaign);
    if (!(c.acos <= target)) continue;
    const room = cap - daily;
    const raise = Math.min(c.budget * PACER.maxRaise, room);
    const acosTxt = `${Math.round(c.acos * 100)}% ACoS (target ${Math.round(target * 100)}%)`;
    if (raise < 1) {
      findings.push({ severity: "low", title: `${c.campaign} runs out of budget, but you're at your ad budget limit`, detail: `Hit its budget on ${c.capped} of ${c.days} days at ${acosTxt}. Raise the monthly limit in your strategy if you want it to run all day.`, line: `${c.campaign} wants more money and you told me to hold the line.`, valueMonthly: 0 });
      continue;
    }
    const proposed = r2(c.budget + raise);
    daily += proposed - c.budget;
    const extraSales = r2(((proposed - c.budget) * c.capped * (30 / period)) / c.acos);
    const h = o.hours?.length && c.campaignId ? outHour(c.campaignId, o.hours, days) : null;
    const when = h !== null ? ` On those days it usually ran out around ${hourText(h)} (Amazon's hourly data).` : " I see daily totals, not the hour it ran out.";
    n++;
    proposals.push({
      code: `C${n}`, kind: "pacing", campaign: c.campaign, adGroup: "", target: c.campaign, current: c.budget, proposed,
      reason: `Hit its ${money(c.budget)} daily budget on ${c.capped} of the last ${c.days} days it ran (spend ≥ 95% of budget) at ${acosTxt}. After that it stops showing until midnight.${when} Raise the budget ${money(c.budget)} → ${money(proposed)} (+${Math.round((raise / c.budget) * 100)}%, ${raise < c.budget * PACER.maxRaise - 0.005 ? "what's left under your monthly limit" : "the most per step"}).`,
      valueMonthly: extraSales, before: before(c, period), ids: c.campaignId ? { campaignId: c.campaignId } : undefined,
      undo: `Set the daily budget back to ${c.budget}.`,
    });
    findings.push({ severity: "medium", title: `${c.campaign} runs out of budget on profitable days`, detail: `${c.capped} of ${c.days} days at ${acosTxt}.`, line: `${c.campaign} clocks out early on its best days.`, valueMonthly: extraSales });
  }
  return { proposals, findings };
}

const money = (n: number) => `$${n < 100 ? n.toFixed(2).replace(/\.00$/, "") : Math.round(n).toLocaleString("en-US")}`;
