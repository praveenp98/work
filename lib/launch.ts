import { runAction, waitForAction } from "./datadoe";
import { budgetBody, stepper, targetBody } from "./create-campaign";

/**
 * "Launch ads for this product": the starter set a manager builds for a product with no ads, in one tap.
 *   1. Auto campaign (Amazon finds the searches and products; autoCreateTargets), half the daily budget.
 *   2. Keyword campaign: Amazon's own suggested keywords for this ASIN (AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND),
 *      top ones as exact at Amazon's suggested bid, the top few also as broad to find new searches. Other half.
 * Bids come from Amazon's suggestions (median), capped so a launch can't run away. Every step is dry-run first.
 * After 14 days the normal jobs take over: winners get harvested into exact, wasted searches get blocked.
 * Formats checked with DataDoe dry runs and a live suggestion read on a real account (Dec 6); not yet run live.
 */
export interface LaunchKeyword { keyword: string; rank: number; exact: number; broad: number; share?: number }
export interface LaunchPlan { sku: string; asin: string; name: string; budget: number; autoBid: number; keywords: LaunchKeyword[]; broadTop: number }

export const LAUNCH = { budget: 20, minBudget: 10, maxBudget: 200, exact: 12, broad: 5, minBid: 0.2, maxBid: 3 } as const;
const clampBid = (n: number) => Math.round(Math.min(LAUNCH.maxBid, Math.max(LAUNCH.minBid, n)) * 100) / 100;

type BidInfo = { matchType?: string; suggestedBid?: { rangeMedian?: number }; bid?: number };
type Rec = { keyword?: string; bidInfo?: BidInfo[]; searchTermImpressionShare?: number };

/** Amazon's keyword suggestions (bids in cents) → our keywords, best first, no duplicates. */
export function parseSuggestions(result: unknown): LaunchKeyword[] {
  const list = ((result as { success?: { response?: { keywordTargetList?: Rec[] } }[] })?.success ?? []).flatMap((s) => s.response?.keywordTargetList ?? []);
  const seen = new Set<string>();
  const out: LaunchKeyword[] = [];
  for (const r of list) {
    const k = String(r.keyword ?? "").trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    const cents = (m: string) => { const b = (r.bidInfo ?? []).find((x) => String(x.matchType).toUpperCase() === m); return Number(b?.suggestedBid?.rangeMedian ?? b?.bid ?? 0); };
    const ex = cents("EXACT"), br = cents("BROAD");
    if (!ex && !br) continue;
    seen.add(k);
    out.push({ keyword: k, rank: out.length + 1, exact: clampBid((ex || br) / 100), broad: clampBid((br || ex) / 100), ...(typeof r.searchTermImpressionShare === "number" ? { share: r.searchTermImpressionShare } : {}) });
  }
  return out;
}

/**
 * `cap`: the launch bid ceiling worked back from the product's price (lib/launch-kit.ts launchBids: price × 7% × 35%
 * launch ACoS or break-even). Amazon's suggested bids are used only up to it: a $38 product never bids over $0.93.
 */
export function planLaunch(p: { sku: string; asin: string; title: string }, suggestions: LaunchKeyword[], budget: number = LAUNCH.budget, cap?: { exact: number; broad: number; auto: number }): LaunchPlan {
  const keywords = suggestions.slice(0, LAUNCH.exact).map((k) => (cap ? { ...k, exact: clampBid(Math.min(k.exact, cap.exact)), broad: clampBid(Math.min(k.broad, cap.broad)) } : k));
  const top = keywords.slice(0, 5).map((k) => k.exact).sort((a, b) => a - b);
  const median = top.length ? clampBid(top[Math.floor(top.length / 2)]) : 0.75;
  const autoBid = cap ? clampBid(Math.min(median, cap.auto)) : median;
  return { sku: p.sku, asin: p.asin, name: p.title, budget: Math.min(LAUNCH.maxBudget, Math.max(LAUNCH.minBudget, Math.round(budget))), autoBid, keywords, broadTop: Math.min(LAUNCH.broad, keywords.length) };
}

/** Amazon's suggested keywords for one ASIN (a read Action: costs a DataDoe token, changes nothing). */
export async function suggestKeywords(accountId: string, asin: string, key: string): Promise<{ ok: boolean; keywords: LaunchKeyword[]; error?: string }> {
  const r = await runAction(accountId, "AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND", { targetRecommendations: [{ asins: [asin] }] }, { idempotencyKey: key }).catch((e) => ({ ok: false, error: String(e), id: undefined }));
  if (!r.ok || !r.id) return { ok: false, keywords: [], error: r.error ?? "Amazon didn't answer." };
  const fin = await waitForAction(r.id, 15);
  if (!fin || !/COMPLETE|SUCCE/i.test(fin.status)) return { ok: false, keywords: [], error: fin ? String(fin.status) : "Amazon took too long." };
  return { ok: true, keywords: parseSuggestions(fin.result) };
}

const short = (t: string) => (t.split(/\s*[:|–—,]\s+|\s+-\s+/)[0] || t).slice(0, 40).trim();
export const campaignNames = (p: { name: string; sku: string }, day: string) => ({ auto: `Rocco - Launch - ${short(p.name) || p.sku} - Auto - ${day}`, kw: `Rocco - Launch - ${short(p.name) || p.sku} - Keywords - ${day}` });

/** The targets the keyword campaign gets: every picked keyword as exact, the top few also as broad (research). */
export function launchTargets(plan: Pick<LaunchPlan, "keywords" | "broadTop">, where: { campaignId: string; adGroupId: string }) {
  return [
    ...plan.keywords.map((k) => targetBody({ keyword: k.keyword, match: "EXACT" }, where, { bid: k.exact })),
    ...plan.keywords.slice(0, plan.broadTop).map((k) => targetBody({ keyword: k.keyword, match: "BROAD" }, where, { bid: k.broad })),
  ];
}

export interface LaunchResult { status: "applied" | "manual" | "failed"; reason?: string; campaignIds: string[]; done: string[] }

export async function launchProduct(account: { id: string; country: string }, plan: LaunchPlan, key: string, now = new Date()): Promise<LaunchResult> {
  const done: string[] = [], ids: string[] = [];
  const step = stepper(account.id, key);
  const day = now.toISOString().slice(0, 10);
  const names = campaignNames(plan, day);
  const half = Math.max(5, Math.round(plan.budget / 2));
  const stop = (what: string, e?: string): LaunchResult => ({ status: done.length ? "failed" : "manual", reason: `${what} didn't go through (${(e ?? "").slice(0, 160)}).${done.length ? ` Done so far: ${done.join(", ")}. Finish the rest in the Ads console, or pause what was made.` : " Nothing was changed."}`, campaignIds: ids, done });
  const ad = (adGroupId: string) => ({ ads: [{ adProduct: "SPONSORED_PRODUCTS", adGroupId, state: "ENABLED", adType: "PRODUCT_AD", creative: { productCreative: { productCreativeSettings: { advertisedProduct: { productIdType: "SKU", productId: plan.sku } } } } }] });
  const campaign = (name: string, auto: boolean) => ({ campaigns: [{ name, adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", startDateTime: now.toISOString(), marketplaceScope: "SINGLE_MARKETPLACE", marketplaces: [account.country], ...(auto ? { autoCreationSettings: { autoCreateTargets: true } } : {}), budgets: budgetBody(half) }] });

  // 1. Auto campaign.
  const a = await step("AMAZON_ADS_CAMPAIGNS_ADD", campaign(names.auto, true), "campaignId");
  if (!a.ok || !a.id) return stop("Creating the auto campaign", a.error);
  ids.push(a.id); done.push(`auto campaign ($${half}/day)`);
  const ag = await step("AMAZON_ADS_AD_GROUPS_ADD", { adGroups: [{ campaignId: a.id, name: "Auto", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", defaultBid: plan.autoBid }] }, "adGroupId");
  if (!ag.ok || !ag.id) return stop("Adding the auto ad group", ag.error);
  const aa = await step("AMAZON_ADS_ADS_ADD", ad(ag.id));
  if (!aa.ok) return stop("Adding the product ad to the auto campaign", aa.error);
  done.push("auto ad group + product ad");

  // 2. Keyword campaign (only when Amazon suggested keywords).
  if (!plan.keywords.length) return { status: "applied", campaignIds: ids, done };
  const k = await step("AMAZON_ADS_CAMPAIGNS_ADD", campaign(names.kw, false), "campaignId");
  if (!k.ok || !k.id) return stop("Creating the keyword campaign", k.error);
  ids.push(k.id); done.push(`keyword campaign ($${half}/day)`);
  const kg = await step("AMAZON_ADS_AD_GROUPS_ADD", { adGroups: [{ campaignId: k.id, name: "Keywords", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", defaultBid: plan.autoBid }] }, "adGroupId");
  if (!kg.ok || !kg.id) return stop("Adding the keyword ad group", kg.error);
  const ka = await step("AMAZON_ADS_ADS_ADD", ad(kg.id));
  if (!ka.ok) return stop("Adding the product ad to the keyword campaign", ka.error);
  const t = await step("AMAZON_ADS_TARGETS_ADD", { targets: launchTargets(plan, { campaignId: k.id, adGroupId: kg.id }) });
  if (!t.ok) return stop("Adding the keywords", t.error);
  done.push(`${plan.keywords.length} exact + ${plan.broadTop} broad keywords`);
  return { status: "applied", campaignIds: ids, done };
}
