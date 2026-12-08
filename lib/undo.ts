import { runAction } from "./datadoe";
import { adsState } from "./stock-ads";
import { priceBody } from "./reseller";
import { removeBody } from "./budget-rules";
import { placementList } from "./rules/placement";
import type { Proposal } from "./rules/types";
import type { Action } from "./store/types";

/**
 * Undo a change Rocco made in Amazon: put the old value back.
 *  - budget / pacing → the campaign's previous daily budget (exact)
 *  - placement → the campaign's previous placement adjustments (the whole list, exact)
 *  - day-of-week schedule → the budget rule Rocco attached is detached from the campaign
 *  - bid    → the target's previous cost per click (the price it was paying before the change)
 *  - low-stock ad pause → the same ads back on
 *  - price (reseller Buy Box match / aged price drop) → the SKU's old listing price
 *  - negative → the negative target Rocco added is removed (AMAZON_ADS_TARGETS_REMOVE; format dry-run checked Dec 7)
 *  - best-variation swap → the old ad back on, the new one paused; brand defense → its campaign paused
 * New campaigns can't be removed by Rocco: they're paused instead (see CANT_UNDO).
 */
export interface UndoPlan { type: string; details: Record<string, unknown[]>; back: string; /** negative without a saved ID: look it up before removing */ lookup?: true }

export function reversePlan(p: Proposal): UndoPlan | null {
  const ids = p.ids ?? {};
  if (p.kind === "placement" && ids.campaignId && p.placementAdj && typeof p.current === "number") {
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: ids.campaignId, placementBidAdjustments: placementList(p.placementAdj) }] }, back: `${p.target} adjustment back to ${p.current}%` };
  }
  if (p.kind === "daypart" && ids.campaignId && ids.budgetRuleId) {
    return { type: "AMAZON_ADS_SP_BUDGET_RULES_REMOVE", details: removeBody(ids.campaignId, ids.budgetRuleId), back: "schedule rule removed from the campaign" };
  }
  if ((p.kind === "budget" || p.kind === "pacing") && ids.campaignId && typeof p.current === "number" && p.current >= 1) {
    const v = Math.round(p.current * 100) / 100;
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: ids.campaignId, budgets: [{ budgetType: "MONETARY", recurrenceTimePeriod: "DAILY", budgetValue: { monetaryBudgetValue: { monetaryBudget: { value: v } } } }] }] }, back: `budget back to $${v.toFixed(2)}/day` };
  }
  if (p.kind === "bid" && ids.keywordId && typeof p.current === "number" && p.current > 0.02) {
    const v = Math.round(p.current * 100) / 100;
    return { type: "AMAZON_ADS_TARGETS_UPDATE", details: { targets: [{ targetId: ids.keywordId, adProduct: p.ad === "sb" ? "SPONSORED_BRANDS" : "SPONSORED_PRODUCTS", bid: v }] }, back: `bid back to $${v.toFixed(2)}` };
  }
  if (p.kind === "price" && typeof p.current === "number" && p.current > 0 && p.target) {
    // Reseller Buy Box match / aged price drop (lib/reseller.ts): the SKU's old listing price.
    const v = Math.round(p.current * 100) / 100;
    return { type: "AMAZON_LISTINGS_PRICING_UPDATE", details: priceBody(p.target, v), back: `price back to ${v.toFixed(2)}` };
  }
  if (p.kind === "negative" && (ids.targetId || ids.adGroupId)) {
    // No ID saved (Amazon doesn't return one for new negatives): undoInAmazon looks it up by ad group + keyword first.
    return { type: "AMAZON_ADS_TARGETS_REMOVE", details: { targets: [{ targetId: ids.targetId ?? "", adProduct: "SPONSORED_PRODUCTS" }] }, back: `negative "${p.target}" removed`, ...(ids.targetId ? {} : { lookup: true }) };
  }
  if (p.kind === "child" && ids.adIds?.length && p.swap && (p.swap.newAdId || p.swap.had)) {
    // Best variation swap: the old ad back on; the ad Rocco added paused (one ad that was already running stays on).
    const added = p.swap.newAdId ? adsState([p.swap.newAdId], "PAUSED").ads : [];
    return { type: "AMAZON_ADS_ADS_UPDATE", details: { ads: [...adsState(ids.adIds, "ENABLED").ads, ...added] }, back: added.length ? `${p.target} ad back on, ${p.swap.to} paused` : `${p.target} ad back on` };
  }
  if (p.kind === "harvest" && ids.campaignId) {
    // Winners campaign: paused (Amazon's API can't delete one). The negatives added in the old ad groups stay, by design:
    // remove them by hand if you want those searches back there.
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: ids.campaignId, state: "PAUSED" }] }, back: "new winners campaign paused" };
  }
  if (p.kind === "defense" && ids.campaignId) {
    return { type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: ids.campaignId, state: "PAUSED" }] }, back: "brand defense campaign paused" };
  }
  if (p.kind === "ads_down" && ids.adIds?.length) {
    return { type: "AMAZON_ADS_ADS_UPDATE", details: adsState(ids.adIds, "ENABLED"), back: `${ids.adIds.length} ad${ids.adIds.length === 1 ? "" : "s"} back on` };
  }
  return null;
}

export const canUndo = (a: Pick<Action, "status" | "proposal">) => a.status !== "reverted" && !!reversePlan(a.proposal);

/** Dry run, then live (idempotent per change). */
export async function undoInAmazon(accountId: string, a: Action): Promise<{ ok: true; back: string } | { ok: false; error: string }> {
  const plan = reversePlan(a.proposal);
  if (!plan) return { ok: false, error: "This change can't be undone automatically. Steps: " + a.proposal.undo };
  if (plan.lookup) {
    const { findNegativeId } = await import("./negative-lookup");
    const p = a.proposal;
    const id = await findNegativeId(accountId, p.ids!.adGroupId!, p.target, p.matchType === "negative product").catch(() => undefined);
    if (!id) return { ok: false, error: `Amazon hasn't listed this negative in the daily data yet, so I can't find its ID. Try Undo again tomorrow, or remove "${p.target}" now in the Ads console: ${p.campaign} → ${p.adGroup} → Negative targeting.` };
    plan.details = { targets: [{ targetId: id, adProduct: "SPONSORED_PRODUCTS" }] };
  }
  // Amazon takes up to 100 items per request; split bigger undos (e.g. many paused ads).
  const [field, list] = Object.entries(plan.details)[0];
  for (let i = 0; i < list.length; i += 100) {
    const details = { [field]: list.slice(i, i + 100) };
    const dry = await runAction(accountId, plan.type, details, { dryRun: true });
    if (!dry.ok) return { ok: false, error: `Amazon said no to the undo (${(dry.error ?? "").slice(0, 120)}). ${i ? "Part of it was undone." : "Nothing changed."}` };
    const live = await runAction(accountId, plan.type, details, { idempotencyKey: `rocco:undo:${a.id}:${i}` });
    if (!live.ok) return { ok: false, error: `Amazon said no to the undo (${(live.error ?? "").slice(0, 120)}). ${i ? "Part of it was undone." : "Nothing changed."}` };
  }
  return { ok: true, back: plan.back };
}

/** What Rocco can't take back, shown on the change log so nobody's surprised. */
export const CANT_UNDO: { what: string; instead: string }[] = [
  { what: "New campaigns", instead: "Amazon doesn't let a campaign be deleted through the API: Rocco pauses it instead (it stops spending at once)." },
  { what: "Listing text that Amazon already indexed", instead: "Rocco puts the old text back, but Amazon may take a few days to re-index search terms." },
  { what: "Removal orders", instead: "Once Amazon starts picking the units, the order can't be cancelled. Rocco only creates them with your tap." },
  { what: "Restock shipments that have shipped", instead: "A shipment plan can be cancelled until it's shipped; after that the units are on their way." },
  { what: "Negatives made today", instead: "Amazon gives no ID for a new negative: Undo finds it in the next daily data (usually by tomorrow). Until then, remove it in the Ads console under the ad group's negative targeting." },
];
