import { randomUUID } from "node:crypto";
import { analyzePacing } from "./rules/budget-pacer";
import { isCapped } from "./rules/hourly";
import { analyzeDaypart, type DaypartView } from "./rules/daypart";
import type { CampDay, HourRow } from "./rules/hourly";
import type { Proposal } from "./rules/types";
import type { Daily } from "./daily";
import type { Run, Store, Workspace } from "./store/types";
import { brandSettings } from "./workspace";

/**
 * Ad depth jobs from the daily pull (Dec 5): the budget pacer (C codes) and the day-of-week / day-and-hour schedule
 * (D codes), per connected account. Inputs are DataDoe export rows that the pull already has (the campaign-by-date
 * table) plus, when the account has Amazon Marketing Stream switched on, the campaign-by-hour table. Pure rules live
 * in lib/rules/budget-pacer.ts and lib/rules/daypart.ts; this file only maps rows and saves the run.
 * A run is saved even when empty (kind "sp_depth"), so yesterday's jobs don't linger once they no longer apply.
 */
export const DEPTH_KIND = "sp_depth";

const num = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,%\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const isSp = (r: Record<string, unknown>) => !r.ad_campaign_type || /PRODUCT/i.test(String(r.ad_campaign_type));

/** DataDoe campaign-by-date rows → per-campaign days (SP only). The rule-raised budget counts when a rule applied. */
export function campDays(rows: Record<string, unknown>[]): CampDay[] {
  const out: CampDay[] = [];
  for (const r of rows) {
    const date = String(r.date ?? "").slice(0, 10);
    if (!isSp(r) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const rb = num(r.ad_campaign_rule_based_budget_amount);
    const rule = String(r.ad_campaign_applicable_budget_rule_id ?? "").trim();
    out.push({
      date, campaign: String(r.ad_campaign_name ?? ""), campaignId: r.ad_campaign_id ? String(r.ad_campaign_id) : undefined,
      status: r.ad_campaign_status ? String(r.ad_campaign_status) : undefined,
      budget: rb > 0 ? rb : num(r.ad_campaign_budget_amount), spend: num(r.ad_spend), sales: num(r.ad_sales), orders: num(r.ad_orders), clicks: num(r.ad_clicks),
      ...(rule ? { ruleId: rule } : {}),
    });
  }
  return out;
}

/** DataDoe campaign-by-hour rows (Amazon Marketing Stream) → hour rows (SP only). */
export function hourRows(rows: Record<string, unknown>[]): HourRow[] {
  return rows.filter(isSp).map((r) => ({
    campaignId: String(r.ad_campaign_id ?? ""), date: String(r.date ?? "").slice(0, 10), hour: Math.round(num(r.local_hour)), weekday: Math.round(num(r.weekday)),
    spend: num(r.ad_spend), sales: num(r.ad_click_attributed_sales), orders: num(r.ad_click_attributed_conversions), clicks: num(r.ad_clicks),
  })).filter((h) => h.campaignId && /^\d{4}-\d{2}-\d{2}$/.test(h.date));
}

/** The account's daily ad totals for the last `weeks` weeks (the weekday pattern), from ws.amazon.daily. */
export function accountDays(daily: Daily | undefined, now: Date, weeks = 8) {
  const from = new Date(now.getTime() - weeks * 7 * 86_400_000).toISOString().slice(0, 10);
  return Object.entries(daily ?? {}).filter(([d, v]) => d >= from && v.as !== undefined)
    .map(([date, v]) => ({ date, spend: v.as ?? 0, sales: v.asa ?? 0, orders: v.ao ?? 0, clicks: v.ac ?? 0 }));
}

export interface DepthResult { run: Run; view: DaypartView; at: string }

/**
 * Run both jobs for one account and save the run. `skip`: campaigns other jobs already change today (the regular
 * budget job's G codes), so two jobs never touch one campaign's budget the same day.
 */
export async function runAdDepth(store: Store, ws: Workspace, brand: string, o: { campaignRows: Record<string, unknown>[]; hourly?: Record<string, unknown>[]; daily?: Daily; now?: Date }): Promise<DepthResult | null> {
  const now = o.now ?? new Date();
  const days = campDays(o.campaignRows);
  if (!days.length) return null;
  const hours = o.hourly?.length ? hourRows(o.hourly) : undefined;
  const s = brandSettings(ws, brand);
  const settings = { targetAcos: s.targetAcos, goals: s.goals, monthlyAdBudget: s.monthlyAdBudget };
  // Campaigns the regular budget job (sp_campaign run, kind "budget") already proposes today.
  const regular = (await store.listRuns(ws.id, { limit: 50 })).find((r) => r.brand === brand && r.kind === "sp_campaign");
  const skip = new Set<string>((regular?.proposals ?? []).filter((p) => p.kind === "budget").flatMap((p) => [p.campaign, p.ids?.campaignId ?? ""]).filter(Boolean));
  const pacing = analyzePacing(days.filter((d) => !skip.has(d.campaignId ?? "") && !skip.has(d.campaign)), settings, { hours });
  for (const p of pacing.proposals) { skip.add(p.campaign); if (p.ids?.campaignId) skip.add(p.ids.campaignId); }
  const daypart = analyzeDaypart(days, settings, { hours, accountDays: accountDays(o.daily, now), skip, now });
  const proposals: Proposal[] = [...pacing.proposals, ...daypart.proposals];
  const at = now.toISOString();
  const run: Run = { id: randomUUID(), workspaceId: ws.id, brand, kind: DEPTH_KIND, createdAt: at, proposals };
  await store.addRun(run);
  const camps = new Map<string, number>();
  for (const d of days) if (!/paused|archived/i.test(d.status ?? "")) camps.set(d.campaignId ?? d.campaign, (camps.get(d.campaignId ?? d.campaign) ?? 0) + (isCapped(d) ? 1 : 0));
  const pacer = { campaigns: camps.size, capped: [...camps.values()].filter((n) => n >= 3).length, jobs: pacing.proposals.length };
  return { run, view: { ...daypart.view, pacer }, at };
}
