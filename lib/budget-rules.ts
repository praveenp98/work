import { findId, runAction, waitForAction } from "./datadoe";
import type { BudgetRuleSpec, Proposal } from "./rules/types";

/**
 * Schedule-based Sponsored Products budget rules (day-of-week / day-and-hour schedule jobs, lib/rules/daypart.ts).
 * Request shapes from DataDoe's published action schema (GET /api/v1/spec/action-scheme.md and the OpenAPI
 * ActionRequestAdsSpBudgetRulesAddDetails / ActionRequestAdsBudgetRulesAssociateDetails / …RemoveDetails, read Dec 5):
 *   ADD       { budgetRules: [{ name, ruleType: "SCHEDULE", budgetIncreaseBy: { type: "PERCENT", value },
 *               duration: { dateRangeTypeRuleDuration: { startDate, endDate } },
 *               recurrence: { type: "WEEKLY", daysOfWeek, intraDaySchedule?: [{ startTime, endTime }] } }] }
 *   ASSOCIATE { associations: [{ campaignId, budgetRuleIds: [ruleId] }] }
 *   REMOVE    { removals: [{ campaignId, budgetRuleId }] }  (detaches; the rule stays available, unused)
 * Not yet run against a live account (only these shapes and unit tests with a mocked DataDoe).
 */
export function ruleBody(r: BudgetRuleSpec) {
  const weekly = r.days.length > 0 && r.days.length < 7;
  return {
    budgetRules: [{
      name: r.name, ruleType: "SCHEDULE", budgetIncreaseBy: { type: "PERCENT", value: r.raisePct },
      duration: { dateRangeTypeRuleDuration: { startDate: r.startDate, endDate: r.endDate } },
      recurrence: { type: weekly ? "WEEKLY" : "DAILY", ...(weekly ? { daysOfWeek: r.days } : {}), ...(r.hours ? { intraDaySchedule: [{ startTime: r.hours.start, endTime: r.hours.end }] } : {}) },
    }],
  };
}
export const associateBody = (campaignId: string, ruleId: string) => ({ associations: [{ campaignId, budgetRuleIds: [ruleId] }] });
export const removeBody = (campaignId: string, ruleId: string) => ({ removals: [{ campaignId, budgetRuleId: ruleId }] });

export type RuleOutcome = { ok: true; ruleId: string } | { ok: false; error: string; disabled?: boolean };

/** Create the rule (dry run → live → wait for its ID), then attach it to the campaign (dry run → live). */
export async function applyBudgetRule(accountId: string, p: Proposal, key: string): Promise<RuleOutcome> {
  const campaignId = p.ids?.campaignId;
  if (!p.rule || !campaignId) return { ok: false, error: "Amazon IDs for this campaign aren't in the data yet." };
  const add = ruleBody(p.rule);
  const dry = await runAction(accountId, "AMAZON_ADS_SP_BUDGET_RULES_ADD", add, { dryRun: true }).catch((e) => ({ ok: false, error: String(e) }));
  if (!dry.ok) return { ok: false, error: dry.error ?? "rejected", disabled: /disabled|not enabled|enable it/i.test(dry.error ?? "") };
  const live = await runAction(accountId, "AMAZON_ADS_SP_BUDGET_RULES_ADD", add, { idempotencyKey: `${key}:rule` }).catch((e) => ({ ok: false, error: String(e), id: undefined }));
  if (!live.ok || !live.id) return { ok: false, error: live.error ?? "no action id" };
  const fin = await waitForAction(live.id);
  if (!fin || /FAIL|ERROR|REJECT|CANCEL/i.test(fin.status)) return { ok: false, error: fin ? `${fin.status} ${JSON.stringify(fin.error ?? "").slice(0, 160)}` : "timed out" };
  const ruleId = findId(fin.result, "ruleId") ?? findId(fin.result, "budgetRuleId");
  if (!ruleId) return { ok: false, error: "the rule was created but Amazon didn't return its ID, so it isn't attached. Attach it in Campaign Manager, or delete it." };
  const assoc = associateBody(campaignId, ruleId);
  const d2 = await runAction(accountId, "AMAZON_ADS_SP_BUDGET_RULES_ASSOCIATE", assoc, { dryRun: true }).catch((e) => ({ ok: false, error: String(e) }));
  if (!d2.ok) return { ok: false, error: `the rule was created but attaching it was refused (${(d2.error ?? "").slice(0, 120)})`, disabled: /disabled|not enabled|enable it/i.test(d2.error ?? "") };
  const l2 = await runAction(accountId, "AMAZON_ADS_SP_BUDGET_RULES_ASSOCIATE", assoc, { idempotencyKey: `${key}:assoc` }).catch((e) => ({ ok: false, error: String(e) }));
  if (!l2.ok) return { ok: false, error: `the rule was created but attaching it was refused (${(l2.error ?? "").slice(0, 120)})` };
  return { ok: true, ruleId };
}
