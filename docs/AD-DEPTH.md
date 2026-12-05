# Ad depth (Dec 5, 2026)

Five ad features Praveen asked for after the Dr. PPC check (docs/COMPETITOR-DRPPC.md). All five are on **Hire Rocco and
Rocco Agency only**: `lib/plan-gate.ts` `AD_KINDS` includes `placement`, `pacing` and `daypart`, so Rocco Reseller never
sees these jobs, and the two dashboard cards render only when `can(ws, "ads")`.

Every job follows the normal path: a pure rule in `lib/rules/` → proposals in Today's jobs (same card, the rule's reason
under each item) → Approve → DataDoe dry run → live write with an idempotency key → logged in the change log → result
check after 7 days → Undo puts the old value back. No job changes anything without an approval, apart from the autopilot
level the seller picked (same as the other ad jobs).

None of the new write shapes (placement adjustments, budget rules) has been run on a live account yet. They come from
DataDoe's published action schema (read Dec 5) and are covered by tests against a mocked DataDoe. **Run the first one on
Habit Nest (founder test) before telling customers it's proven.**

## What Praveen must switch on

**DataDoe Settings → Actions** (per organization; without them the dry run fails and the card says the change type is
off):

| Action | Used by |
|---|---|
| `AMAZON_ADS_CAMPAIGNS_UPDATE` | Placement Boost (apply + undo), budget pacer (apply + undo). Already needed by the budget job. |
| `AMAZON_ADS_SP_BUDGET_RULES_ADD` | Schedule job: creates the rule |
| `AMAZON_ADS_SP_BUDGET_RULES_ASSOCIATE` | Schedule job: attaches the rule to the campaign |
| `AMAZON_ADS_SP_BUDGET_RULES_REMOVE` | Schedule job: Undo (detaches the rule) |

**Data** (DataDoe tables; none needs a setting except the hourly one):

| Table | Used for | Cost |
|---|---|---|
| `amazon_ads_placement_by_campaign_by_date` | Placement Boost (per placement per day, refreshed 2am) | +2 tokens per group export a day |
| `amazon_ads_campaigns_raw` (`ad_campaign_optimization_placement_bid_adjustments`) | Current placement %s, so a change is one tap. Exported only when placement rows came in | +2 tokens per group export a day |
| `amazon_ads_performance_by_campaign_by_date` (+ `ad_campaign_rule_based_budget_amount`, `ad_campaign_applicable_budget_rule_id`) | Budget pacer + schedule (already exported for the budget job; 2 more columns, no extra export) | 0 |
| `amazon_ads_performance_by_campaign_by_hour` | Optional: run-out hour in the pacer's reason, hour window in the schedule, hour-of-day chart. **Needs Amazon Marketing Stream "AMS Traffic" + "AMS Conversion" switched on for the account in DataDoe.** Rows don't count toward billing, the underlying AMS tables may | +2 tokens per group export a day (only when the table exists) |

So a group of accounts costs up to 6 more tokens a day (about 180 a month per group). With Marketing Stream off, the
hourly export is skipped (`findSource` finds no table) and costs nothing.

## 1. Placement Boost

- **Rule:** `lib/rules/placement.ts` `analyzePlacements`. Compares Top of search and Product pages with the target, rest
  of search shown as the baseline. Raise when ACoS ≤ 80% of target with ≥ 20 clicks and ≥ 2 orders: +20 points when
  ACoS ≤ 60% of target, else +10, never above 900%. Lower when ACoS is over break-even with ≥ $20 spend: −20 points,
  never below 0%. Already at 0%: a finding only (the fix is bids and search terms).
- **One change per campaign per day**, a cut before a raise. Each change sends the campaign's full adjustment list, so
  two changes on one campaign at once would overwrite each other and blur the result check.
- **Reason:** "Top of search: 18% ACoS on 120 clicks and 36 orders vs 40% on rest of search (your target 30%, break-even
  45%). … raise its adjustment 35% → 45%".
- **$ estimate:** a +p point move on a placement at c% scales its bids by about p/(100+c); profit change = that share ×
  (sales × break-even − spend), ×30/days. Only when the report's days are known; otherwise $0 shown.
- **Apply:** `AMAZON_ADS_CAMPAIGNS_UPDATE` `{ campaigns: [{ campaignId, placementBidAdjustments: [TOP_OF_SEARCH, PRODUCT_PAGE, REST_OF_SEARCH] }] }`
  (`placementList`). **Undo** sends the old list.
- **Limits:** one tap only when the daily pull found the campaign's current %s (`amazon_ads_campaigns_raw`). From an
  uploaded placement report the job says the change in points and is manual. Placement results are not yet graded by
  the 7-day check (bids and budgets are); the log shows old → new %.

## 2. Budget pacer ("budget-capped pacing")

- **Rule:** `lib/rules/budget-pacer.ts` `analyzePacing`, from DataDoe's campaign-by-date rows (`lib/ad-depth.ts`).
  A day "hit its budget" when spend ≥ 95% of that day's budget (the rule-raised budget when a budget rule applied).
  Qualifies: enabled, ≥ 3 capped days and ≥ 25% of active days, ACoS at or under its target (product goals count),
  ≥ 3 orders, average budget use under 90%, no budget rule on it. Raise ≤ +30%, inside the monthly ad budget limit
  (at the limit it's a finding, not a change).
- **No overlap:** at 90%+ average use the regular budget job (G codes) already raises it, and campaigns that job
  proposes today are skipped.
- **Honest:** daily totals say *that* it ran out, not *when*. The reason says "I see daily totals, not the hour it ran
  out." With the hourly table it says the usual run-out hour (median over capped days). This is not hour-by-hour
  pacing. The existing midday budget alert (1 PM, lib/pacing.ts) stays the intraday warning.
- **$ estimate:** the extra budget on days like the capped ones, at the campaign's own ACoS = more sales a month (est.).
- **Apply / undo:** the same `AMAZON_ADS_CAMPAIGNS_UPDATE` budget change as the budget job; undo restores the old budget.

## 3. Branded vs non-branded

- **Rule:** `lib/rules/brand-split.ts` `brandSplit` (pure, tested). A search is branded when it contains a brand phrase:
  the account name and the strategy's brand terms (`brandPhrases`, also joined forms: "bamboo co" + "bambooco").
- Stored as flat stats on each search term snapshot (`splitStats`), read back with `splitFromStats` (null for older
  snapshots), so no new table.
- **Card:** `components/dash/AdDepthCards.tsx` `BrandSplitCard`: ACoS for each lane, spend/sales/search count, the
  non-branded share of ad sales, and the phrases used. Nothing estimated.
- **Limit:** only as good as the brand words. With none set, everything counts as non-branded and the card says so.

## 4. Clicks-per-order line on each negative

- The rule was **not** changed. Its real line is **2×**, not 3×: a search is blocked when the expected orders at the
  ad group's (or account's) conversion rate reach 2, i.e. clicks ≥ 2 × clicks-per-order, and never under the
  min-clicks floor (10 by default). `EXPECTED_ORDERS_LINE = 2` in `lib/rules/negatives.ts`.
- Each negative's reason now says it: "This ad group converts 1 order per 9 clicks, so 2× that = 18 clicks with no
  order is the line." (one decimal; "≈ 6.6, so 7 clicks" when rounding up), plus "(I never call one before 10 clicks)"
  when the floor applies, and the money line ($ spent with no order at break-even).
- Shown under each item on the job card (`JobItem.why`).

## 5. Dayparting → schedule job

- **Rule:** `lib/rules/daypart.ts` `analyzeDaypart`. Best weekdays = days with ≥ 3 orders whose ACoS is under
  min(target, 85% of the account's); 1–3 such days or no pattern. A campaign qualifies when it's profitable, enabled,
  has no budget rule, isn't changed today by the pacer or the budget job, and hit its budget on ≥ 2 of those days.
  Change: an Amazon schedule budget rule, +20% on those days, for 8 weeks (then re-checked).
- **Without hourly data:** a **day-of-week schedule** from 8 weeks of daily totals. Job title, card and reason all say so
  ("I can't see hours without Amazon's hourly data").
- **With hourly data** (≥ 14 days of Marketing Stream rows): **day-and-hour schedule**, the same days plus one window
  (3–12 hours, best earnings at target: sales × target − spend; Amazon allows one window per rule).
- **Apply:** `lib/budget-rules.ts` `applyBudgetRule`: `AMAZON_ADS_SP_BUDGET_RULES_ADD` (dry run → live) → wait for the
  rule ID → `…_ASSOCIATE` (dry run → live). The rule ID is saved on the proposal. **Undo:** `…_REMOVE` detaches it.
  Bid rules (`SP_BID_RULES_*`) were not used: they have no unlink, so no clean undo.
- **Card:** `ScheduleCard`: ACoS by weekday (or by hour with hourly data) with the target line and best days marked.
- **$ estimate:** 20% more budget on the capped best days at the campaign's ACoS = more sales a month (est.).
- **Limits:** Amazon applies the rule; Rocco can't confirm it fired except through the next days' rule-based budget
  column. Rule shapes are from the spec, not yet run live.

## Files

`lib/rules/{placement,budget-pacer,daypart,hourly,brand-split,negatives}.ts`, `lib/parsers/placement.ts`,
`lib/ad-depth.ts`, `lib/budget-rules.ts`, `lib/datadoe-sync.ts` (placement pull, adjustments + hourly exports, ad depth
run `sp_depth` saved even when empty), `lib/apply.ts`, `lib/undo.ts`, `lib/jobs.ts`, `components/dash/AdDepthCards.tsx`,
`components/dash/JobCards.tsx`. Tests: `lib/ad-depth.test.ts`, `lib/rules/brand-split.test.ts`,
`lib/rules/negatives-line.test.ts`, `lib/rules/score.test.ts`.
