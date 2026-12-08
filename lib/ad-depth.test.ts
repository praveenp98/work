import { approved } from "./test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountDays, campDays, hourRows, runAdDepth } from "./ad-depth";
import { applyMany, planFor } from "./apply";
import { applyBudgetRule, ruleBody } from "./budget-rules";
import { PULLS, toAmazonTable } from "./datadoe-sync";
import { buildJobs } from "./jobs";
import { visibleProposals } from "./plan-gate";
import { parsePlacementTable } from "./parsers/placement";
import { analyzePacing, PACER } from "./rules/budget-pacer";
import { analyzeDaypart, bestWeekdays, scheduleLabel } from "./rules/daypart";
import type { CampDay, HourRow } from "./rules/hourly";
import { analyzePlacements, parseAdjustments, placementList, PLACEMENT_MAX } from "./rules/placement";
import type { Proposal } from "./rules/types";
import { MemoryStore } from "./store/memory";
import { reversePlan } from "./undo";
import { createWorkspace } from "./workspace";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const S = { targetAcos: 0.3, breakevenAcos: 0.45, days: 30 };
const row = (campaign: string, placement: "top" | "product" | "rest", clicks: number, spend: number, sales: number, orders: number, adjustments?: Partial<Record<"top" | "product" | "rest", number>>) =>
  ({ campaign, campaignId: `id-${campaign}`, placement, raw: placement, clicks, spend, sales, orders, ...(adjustments ? { adjustments } : {}) });

describe("Placement Boost", () => {
  it("raises a placement under target from its current %, capped at +20 points, with the rest-of-search baseline and a $ estimate", () => {
    const a = analyzePlacements([row("C", "top", 100, 100, 1000, 30, { top: 50, product: 0, rest: 0 }), row("C", "rest", 80, 80, 200, 6, { top: 50, product: 0, rest: 0 })], S);
    const p = a.proposals[0];
    expect(p).toMatchObject({ code: "P1", kind: "placement", target: "Top of search", current: 50, proposed: 70, changePct: 20, placementAdj: { top: 50, product: 0, rest: 0 }, ids: { campaignId: "id-C" } });
    expect(p.reason).toMatch(/Top of search: 10% ACoS on 100 clicks and 30 orders vs 40% on rest of search/);
    expect(p.reason).toMatch(/50% → 70%/);
    // +20 points on a 50% adjustment ≈ 20/150 of that placement's traffic: (1000 × 0.45 − 100) × 0.1333 = $46.67/mo
    expect(p.valueMonthly).toBeCloseTo(46.67, 1);
  });

  it("never goes above 900% or below 0%; already at 0% is a finding, not a change", () => {
    const top = analyzePlacements([row("C", "top", 100, 100, 1000, 30, { top: 890 })], S).proposals[0];
    expect(top.proposed).toBe(PLACEMENT_MAX);
    expect(analyzePlacements([row("C", "top", 100, 100, 1000, 30, { top: 900 })], S).proposals).toHaveLength(0);
    const down = analyzePlacements([row("C", "product", 60, 60, 100, 3, { product: 15 })], S).proposals[0];
    expect(down).toMatchObject({ current: 15, proposed: 0, changePct: -15 });
    const zero = analyzePlacements([row("C", "product", 60, 60, 100, 3, { product: 0 })], S);
    expect(zero.proposals).toHaveLength(0);
    expect(zero.findings[0].detail).toMatch(/already 0%/);
  });

  it("no $ estimate when the report's days are unknown (uploads without dates)", () => {
    expect(analyzePlacements([row("C", "top", 100, 100, 1000, 30)], { ...S, days: null }).proposals[0].valueMonthly).toBe(0);
  });

  it("one change per campaign per day, a cut first", () => {
    const ps = analyzePlacements([row("C", "top", 100, 100, 1000, 30, {}), row("C", "product", 60, 60, 100, 3, { product: 30 })], S).proposals;
    expect(ps).toHaveLength(1);
    expect(ps[0].target).toBe("Product pages");
  });

  it("apply sends the campaign's full list with one placement changed; undo puts the old list back", () => {
    const p = analyzePlacements([row("C", "top", 100, 100, 1000, 30, { top: 50, product: 10, rest: 5 })], S).proposals[0];
    expect(planFor(p)).toEqual({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: "id-C", placementBidAdjustments: [{ placement: "TOP_OF_SEARCH", percentage: 70 }, { placement: "PRODUCT_PAGE", percentage: 10 }, { placement: "REST_OF_SEARCH", percentage: 5 }] }] } });
    expect(reversePlan(p)).toMatchObject({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: "id-C", placementBidAdjustments: [{ placement: "TOP_OF_SEARCH", percentage: 50 }, { placement: "PRODUCT_PAGE", percentage: 10 }, { placement: "REST_OF_SEARCH", percentage: 5 }] }] } });
    // Uploaded report (no current %): no one-tap plan, no undo plan.
    const up = analyzePlacements([row("C", "top", 100, 100, 1000, 30)], S).proposals[0];
    expect(planFor(up)).toBeNull();
    expect(reversePlan(up)).toBeNull();
  });

  it("reads Amazon's adjustment JSON defensively", () => {
    expect(parseAdjustments('[{"placement":"PLACEMENT_TOP","percentage":35},{"placement":"PLACEMENT_PRODUCT_PAGE","percentage":10}]')).toEqual({ top: 35, product: 10, rest: 0 });
    expect(parseAdjustments({ placementBidding: [{ placement: "TOP_OF_SEARCH", percentage: 60 }] })).toEqual({ top: 60, product: 0, rest: 0 });
    expect(parseAdjustments("")).toEqual({ top: 0, product: 0, rest: 0 });
    expect(parseAdjustments("{not json")).toBeNull();
    expect(placementList({ top: 1200 })[0]).toEqual({ placement: "TOP_OF_SEARCH", percentage: 900 });
  });

  it("the daily pull's placement table: SP only, no Amazon Business double count, period dates, current % joined", () => {
    const pull = PULLS.find((p) => p.shape === "placement")!;
    const base = { ad_campaign_name: "C", ad_campaign_id: "77", ad_clicks: "50", ad_spend: "40", ad_sales: "400", ad_orders: "10", ad_campaign_type: "SPONSORED_PRODUCTS" };
    const t = toAmazonTable([
      { ...base, date: "2026-11-05", ad_placement_classification: "Top of Search on-Amazon", ad_campaign_site: "ALL" },
      { ...base, date: "2026-11-05", ad_placement_classification: "Top of Search on-Amazon", ad_campaign_site: "AMAZON_BUSINESS" },
      { ...base, date: "2026-11-06", ad_placement_classification: "Top of Search on-Amazon", ad_campaign_type: "SPONSORED_BRANDS" },
    ], pull, { adjustments: new Map([["77", { top: 25, product: 0, rest: 0 }]]), from: "2026-11-04", to: "2026-12-03" });
    expect(t).toHaveLength(2);
    const { rows, days } = parsePlacementTable(t);
    expect(days).toBe(30);
    expect(rows[0]).toMatchObject({ campaign: "C", campaignId: "77", placement: "top", clicks: 50, adjustment: 25, adjustments: { top: 25, product: 0, rest: 0 } });
  });
});

const day = (date: string, o: Partial<CampDay> = {}): CampDay => ({ date, campaign: "Winner", campaignId: "c1", status: "ENABLED", budget: 20, spend: 10, sales: 60, orders: 2, clicks: 15, ...o });
const dates = (n: number, start = "2026-11-02") => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

describe("Budget pacer (budget-capped pacing, from daily totals)", () => {
  it("raises a profitable campaign that hits its budget on many days by at most 30%, and says it can't see hours", () => {
    const days = dates(28).map((d, i) => day(d, i % 3 === 0 ? { spend: 19.8, sales: 110, orders: 4 } : {}));
    const { proposals } = analyzePacing(days, { targetAcos: 0.3 });
    expect(proposals).toHaveLength(1);
    expect(proposals[0]).toMatchObject({ code: "C1", kind: "pacing", current: 20, proposed: 26, ids: { campaignId: "c1" } });
    expect(proposals[0].reason).toMatch(/Hit its \$20 daily budget on 10 of the last 28 days/);
    expect(proposals[0].reason).toMatch(/I see daily totals, not the hour it ran out/);
    expect(proposals[0].valueMonthly).toBeGreaterThan(0);
    // Applies like a budget change (dry run → live) and undoes to the old budget.
    expect(planFor(proposals[0])?.type).toBe("AMAZON_ADS_CAMPAIGNS_UPDATE");
    expect(JSON.stringify(reversePlan(proposals[0])?.details)).toContain('"value":20');
  });

  it("with hourly data it names the usual run-out hour", () => {
    const days = dates(28).map((d, i) => day(d, i % 3 === 0 ? { spend: 20, sales: 110, orders: 4 } : {}));
    const hours: HourRow[] = days.filter((d) => d.spend >= 20).flatMap((d) => [9, 13, 15].map((h) => ({ campaignId: "c1", date: d.date, hour: h, weekday: 1, spend: 20 / 3 + 0.01, sales: 30, orders: 1, clicks: 5 })));
    expect(analyzePacing(days, { targetAcos: 0.3 }, { hours }).proposals[0].reason).toMatch(/usually ran out around 3 PM/);
  });

  it("skips: unprofitable, rarely capped, already near 90% use (the regular budget job), a budget rule on it, paused; respects the monthly limit", () => {
    const capped = (o: Partial<CampDay> = {}) => dates(28).map((d, i) => day(d, i % 3 === 0 ? { spend: 19.8, sales: 110, orders: 4, ...o } : o));
    expect(analyzePacing(capped({ sales: 20 }), { targetAcos: 0.3 }).proposals).toHaveLength(0);
    expect(analyzePacing(dates(28).map((d, i) => day(d, i === 0 ? { spend: 20 } : {})), { targetAcos: 0.3 }).proposals).toHaveLength(0);
    expect(analyzePacing(dates(10).map((d) => day(d, { spend: 19.5, sales: 100 })), { targetAcos: 0.3 }).proposals).toHaveLength(0);
    expect(analyzePacing(capped({ ruleId: "r1" }), { targetAcos: 0.3 }).proposals).toHaveLength(0);
    expect(analyzePacing(capped({ status: "PAUSED" }), { targetAcos: 0.3 }).proposals).toHaveLength(0);
    const limited = analyzePacing(capped(), { targetAcos: 0.3, monthlyAdBudget: 20 * 30.4 + 2 * 30.4 });
    expect(limited.proposals[0].proposed).toBe(22); // only $2/day left under the limit
    const full = analyzePacing(capped(), { targetAcos: 0.3, monthlyAdBudget: 20 * 30.4 });
    expect(full.proposals).toHaveLength(0);
    expect(full.findings[0].title).toMatch(/ad budget limit/);
    expect(PACER.maxRaise).toBe(0.3);
  });
});

describe("Schedule job (dayparting)", () => {
  // Weekends convert at 10% ACoS, weekdays at 40%; the campaign caps out on weekends.
  const week = dates(56).map((d) => {
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    const weekend = wd === 0 || wd === 6;
    return day(d, weekend ? { spend: 20, sales: 200, orders: 6 } : { spend: 8, sales: 20, orders: 1 });
  });

  it("without hourly data: an honest day-of-week schedule from daily totals, as an Amazon budget rule", () => {
    const now = new Date("2026-12-28T10:00:00Z");
    const { proposals, view } = analyzeDaypart(week, { targetAcos: 0.3 }, { now });
    expect(view.source).toBe("daily");
    expect(scheduleLabel(view.source)).toBe("Day-of-week schedule");
    expect(view.bestDays).toEqual([6, 7]);
    expect(proposals).toHaveLength(1);
    const p = proposals[0];
    expect(p).toMatchObject({ code: "D1", kind: "daypart", rule: { raisePct: 20, days: ["SATURDAY", "SUNDAY"], startDate: "20261229", endDate: "20270222" } });
    expect(p.rule!.hours).toBeUndefined();
    expect(p.reason).toMatch(/Sat and Sun/);
    expect(p.reason).toMatch(/I can't see hours without Amazon's hourly data/);
    expect(ruleBody(p.rule!)).toEqual({ budgetRules: [{ name: p.rule!.name, ruleType: "SCHEDULE", budgetIncreaseBy: { type: "PERCENT", value: 20 }, duration: { dateRangeTypeRuleDuration: { startDate: "20261229", endDate: "20270222" } }, recurrence: { type: "WEEKLY", daysOfWeek: ["SATURDAY", "SUNDAY"] } }] });
    // Undo detaches the rule once its ID is known.
    expect(reversePlan(p)).toBeNull();
    expect(reversePlan({ ...p, ids: { campaignId: "c1", budgetRuleId: "br-9" } })).toMatchObject({ type: "AMAZON_ADS_SP_BUDGET_RULES_REMOVE", details: { removals: [{ campaignId: "c1", budgetRuleId: "br-9" }] } });
  });

  it("with Amazon's hourly data: day-and-hour schedule with one time window", () => {
    const hours: HourRow[] = week.flatMap((d) => Array.from({ length: 24 }, (_, h) => {
      const wd = new Date(`${d.date}T12:00:00Z`).getUTCDay();
      const good = h >= 18 && h < 22;
      return { campaignId: "c1", date: d.date, hour: h, weekday: wd === 0 ? 7 : wd, spend: 1, sales: good && (wd === 0 || wd === 6) ? 30 : 0.5, orders: good && (wd === 0 || wd === 6) ? 1 : 0, clicks: 1 };
    }));
    const { proposals, view } = analyzeDaypart(week, { targetAcos: 0.3 }, { hours, now: new Date("2026-12-28T10:00:00Z") });
    expect(view.source).toBe("hourly");
    expect(view.window).toEqual({ start: 18, end: 22 });
    expect(proposals[0].rule!.hours).toEqual({ start: "18:00:00", end: "22:00:00" });
    expect(proposals[0].reason).toMatch(/from 6 PM to 10 PM/);
  });

  it("no pattern (every day alike), a campaign the pacer or budget job already changes, or one with a rule: no job", () => {
    expect(bestWeekdays(Array.from({ length: 8 }, () => ({ spend: 10, sales: 50, orders: 5, clicks: 10 })), 0.3)).toEqual([]);
    expect(analyzeDaypart(week, { targetAcos: 0.3 }, { skip: new Set(["c1"]) }).proposals).toHaveLength(0);
    expect(analyzeDaypart(week.map((d) => ({ ...d, ruleId: "r" })), { targetAcos: 0.3 }).proposals).toHaveLength(0);
  });

  it("apply: dry run then live for the rule, then dry run then live to attach it; the rule ID rides on the proposal", async () => {
    vi.stubEnv("DATADOE_API_KEY", "k");
    vi.stubGlobal("setTimeout", ((fn: () => void) => { fn(); return 0; }) as unknown as typeof setTimeout);
    const sent: { type: string; dryRun?: boolean; key?: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      const url = String(u);
      if (url.endsWith("/actions")) { const b = JSON.parse(String(init!.body)); sent.push({ type: b.type, dryRun: b.dryRun, key: b.idempotencyKey }); return Response.json({ id: b.dryRun ? undefined : `act-${sent.length}`, status: b.dryRun ? "VALID" : "PENDING" }); }
      if (url.includes("/actions/act-")) return Response.json({ status: "COMPLETED", result: { success: [{ ruleId: "br-42" }] } });
      return Response.json({}, { status: 404 });
    }));
    const p = analyzeDaypart(week, { targetAcos: 0.3 }, { now: new Date("2026-12-28T10:00:00Z") }).proposals[0];
    const [out] = await approved(["acct-1"], () => applyMany("acct-1", [p], "k1"));
    expect(out.status).toBe("applied");
    expect(p.ids?.budgetRuleId).toBe("br-42");
    expect(sent.map((s) => `${s.type}:${s.dryRun ? "dry" : "live"}`)).toEqual(["AMAZON_ADS_SP_BUDGET_RULES_ADD:dry", "AMAZON_ADS_SP_BUDGET_RULES_ADD:live", "AMAZON_ADS_SP_BUDGET_RULES_ASSOCIATE:dry", "AMAZON_ADS_SP_BUDGET_RULES_ASSOCIATE:live"]);
    expect(sent.filter((s) => !s.dryRun).every((s) => !!s.key)).toBe(true);
  });

  it("switched off in DataDoe: the dry run says so and nothing live is sent", async () => {
    vi.stubEnv("DATADOE_API_KEY", "k");
    const sent: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => { const b = JSON.parse(String(init!.body)); sent.push(b.dryRun ? "dry" : "live"); return Response.json({ message: "Action type is disabled for this organization" }, { status: 400 }); }));
    const p = analyzeDaypart(week, { targetAcos: 0.3 }).proposals[0];
    expect(await approved(["acct-1"], () => applyBudgetRule("acct-1", p, "k2"))).toMatchObject({ ok: false, disabled: true });
    expect(sent).toEqual(["dry"]);
  });
});

describe("ad depth from the daily pull + jobs + plan gate", () => {
  it("maps DataDoe rows, saves a run (even an empty one) and the schedule view", async () => {
    const store = new MemoryStore();
    const { ws } = await createWorkspace(store);
    const rows = dates(28).map((d, i) => ({ date: d, ad_campaign_name: "Winner", ad_campaign_id: "c1", ad_campaign_status: "ENABLED", ad_campaign_budget_amount: "20", ad_campaign_rule_based_budget_amount: "", ad_campaign_applicable_budget_rule_id: "", ad_spend: i % 3 === 0 ? "19.8" : "10", ad_sales: i % 3 === 0 ? "110" : "60", ad_orders: i % 3 === 0 ? "4" : "2", ad_clicks: "15", ad_campaign_type: "SPONSORED_PRODUCTS" }));
    expect(campDays([...rows, { ...rows[0], ad_campaign_type: "SPONSORED_BRANDS" }])).toHaveLength(28);
    expect(campDays([{ ...rows[0], ad_campaign_rule_based_budget_amount: "24", ad_campaign_applicable_budget_rule_id: "r1" }])[0]).toMatchObject({ budget: 24, ruleId: "r1" });
    expect(hourRows([{ ad_campaign_id: "c1", date: "2026-11-02", local_hour: "14", weekday: "1", ad_spend: "2", ad_clicks: "3", ad_click_attributed_sales: "20", ad_click_attributed_conversions: "1" }])[0]).toEqual({ campaignId: "c1", date: "2026-11-02", hour: 14, weekday: 1, spend: 2, sales: 20, orders: 1, clicks: 3 });
    expect(accountDays({ "2026-12-01": { as: 5, asa: 20, ao: 1, ac: 4 }, "2026-12-02": { s: 9 } }, new Date("2026-12-05T00:00:00Z"))).toEqual([{ date: "2026-12-01", spend: 5, sales: 20, orders: 1, clicks: 4 }]);

    const r = await runAdDepth(store, ws, "main", { campaignRows: rows, now: new Date("2026-12-05T08:00:00Z") });
    expect(r!.run.kind).toBe("sp_depth");
    expect(r!.run.proposals.map((p) => p.code)).toEqual(["C1"]);
    expect(r!.view.source).toBe("daily");
    // The regular budget job already proposes this campaign today → the pacer leaves it alone.
    await store.addRun({ id: "g", workspaceId: ws.id, brand: "main", kind: "sp_campaign", createdAt: new Date().toISOString(), proposals: [{ code: "G1", kind: "budget", campaign: "Winner", adGroup: "", target: "Winner", reason: "", valueMonthly: 1, undo: "", ids: { campaignId: "c1" } }] });
    const again = await runAdDepth(store, ws, "main", { campaignRows: rows });
    expect(again!.run.proposals).toHaveLength(0); // saved anyway, so yesterday's C1 doesn't linger
  });

  it("jobs: one-tap cards with the rule's reason under each item; placement is manual without current %s", () => {
    const pace: Proposal = { code: "C1", kind: "pacing", campaign: "Winner", adGroup: "", target: "Winner", current: 20, proposed: 26, reason: "Hit its $20 daily budget on 10 of the last 28 days…", valueMonthly: 120, undo: "", ids: { campaignId: "c1" } };
    const known = analyzePlacements([row("C", "top", 100, 100, 1000, 30, { top: 50 })], S).proposals[0];
    const unknown = { ...analyzePlacements([row("D", "top", 100, 100, 1000, 30)], S).proposals[0], code: "P2" };
    const jobs = buildJobs([pace, known]);
    const pj = jobs.find((j) => j.kind === "pacing")!;
    expect(pj.mode).toBe("auto");
    expect(pj.items[0]).toMatchObject({ label: "Winner", detail: "$20.00 → $26.00", why: pace.reason });
    const pl = jobs.find((j) => j.kind === "placement")!;
    expect(pl.mode).toBe("auto");
    expect(pl.items[0].detail).toBe("Top of search: 50% → 70%");
    const manual = buildJobs([unknown]).find((j) => j.kind === "placement")!;
    expect(manual.mode).toBe("manual");
    expect(manual.items[0].detail).toBe("Top of search: +20 points");
  });

  it("ad jobs are hidden on Rocco Reseller", () => {
    const ps = [{ kind: "pacing" }, { kind: "daypart" }, { kind: "placement" }, { kind: "restock" }] as Pick<Proposal, "kind">[];
    expect(visibleProposals({ tier: "reseller" } as never, ps).map((p) => p.kind)).toEqual(["restock"]);
    expect(visibleProposals({ tier: "full" } as never, ps)).toHaveLength(4);
  });
});
