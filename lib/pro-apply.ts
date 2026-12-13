import { budgetBody, stepper, targetBody, type CreateResult } from "./create-campaign";
import { DEFENSE_BID } from "./rules/pro";
import { RANK, rankBudget } from "./rules/rank";
import { adsState } from "./stock-ads";
import type { Proposal } from "./rules/types";

/**
 * Best variation (pro tactic 6, lib/rules/pro.ts bestChild): in the same ad group, add a product ad for the sibling
 * that converts best (AMAZON_ADS_ADS_ADD, same format as winner campaigns), then pause the weak child's ad
 * (AMAZON_ADS_ADS_UPDATE, format dry-run checked Nov 25). Each step is dry-run first. If the pause fails after the new
 * ad went live, both ads run: said plainly, never hidden. Undo (lib/undo.ts) turns the old ad back on and pauses the new.
 */
export async function swapChildAd(accountId: string, p: Proposal, key: string): Promise<{ ok: true; newAdId: string } | { ok: false; error: string }> {
  const g = p.ids?.adGroupId, old = p.ids?.adIds ?? [];
  if (!p.swap || !g || !old.length) return { ok: false, error: "missing ad IDs" };
  const step = stepper(accountId, key);
  if (p.swap.had) {
    // The better sibling already runs in this ad group: only pause the weak ad.
    const pause = await step("AMAZON_ADS_ADS_UPDATE", adsState(old, "PAUSED"));
    return pause.ok ? { ok: true, newAdId: "" } : { ok: false, error: pause.error ?? "the pause didn't go through" };
  }
  const add = await step("AMAZON_ADS_ADS_ADD", { ads: [{ adProduct: "SPONSORED_PRODUCTS", adGroupId: g, state: "ENABLED", adType: "PRODUCT_AD", creative: { productCreative: { productCreativeSettings: { advertisedProduct: { productIdType: "SKU", productId: p.swap.sku } } } } }] }, "adId");
  if (!add.ok || !add.id) return { ok: false, error: add.error ?? "the new ad wasn't created" };
  const pause = await step("AMAZON_ADS_ADS_UPDATE", adsState(old, "PAUSED"));
  if (!pause.ok) return { ok: false, error: `the ${p.swap.to} ad is live, but pausing the ${p.target} ad didn't go through (${pause.error}); both run for now` };
  return { ok: true, newAdId: add.id };
}

/**
 * Brand defense (pro tactic 4): one Sponsored Products campaign "Rocco - Brand defense" ($10/day), one ad group
 * ($0.40 default bid), your selling SKUs as product ads, and your own ASINs as PRODUCT_EXACT targets. Same steps and
 * formats as winner campaigns (lib/create-campaign.ts, dry-run checked Dec 6); every step dry-run first.
 */
export async function createDefenseCampaign(account: { id: string; country: string }, ps: Proposal[], key: string, now = new Date()): Promise<CreateResult> {
  const done: string[] = [];
  const asins = [...new Set(ps.filter((p) => p.kind === "defense").map((p) => p.target.toUpperCase()))];
  const skus = [...new Set(ps.flatMap((p) => p.skus ?? []))].slice(0, 10);
  if (!asins.length || !skus.length) return { status: "manual", reason: "I couldn't tell which of your products to advertise yet.", done };
  const step = stepper(account.id, key);
  const name = `Rocco - Brand defense - ${now.toISOString().slice(0, 10)}`;
  const stop = (what: string, e?: string, campaignId?: string): CreateResult => ({ status: done.length ? "failed" : "manual", reason: `${what} didn't go through (${(e ?? "").slice(0, 160)}).${done.length ? ` Done so far: ${done.join(", ")}. Finish the rest in the Ads console.` : ""}`, campaignId, done });
  const c = await step("AMAZON_ADS_CAMPAIGNS_ADD", { campaigns: [{ name, adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", startDateTime: now.toISOString(), marketplaceScope: "SINGLE_MARKETPLACE", marketplaces: [account.country], budgets: budgetBody(10) }] }, "campaignId");
  if (!c.ok || !c.id) return stop("Creating the brand defense campaign", c.error);
  done.push(`campaign "${name}" ($10/day)`);
  const g = await step("AMAZON_ADS_AD_GROUPS_ADD", { adGroups: [{ campaignId: c.id, name: "Own products", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", defaultBid: DEFENSE_BID }] }, "adGroupId");
  if (!g.ok || !g.id) return stop("Adding the ad group", g.error, c.id);
  done.push("ad group");
  const a = await step("AMAZON_ADS_ADS_ADD", { ads: skus.map((sku) => ({ adProduct: "SPONSORED_PRODUCTS", adGroupId: g.id, state: "ENABLED", adType: "PRODUCT_AD", creative: { productCreative: { productCreativeSettings: { advertisedProduct: { productIdType: "SKU", productId: sku } } } } })) });
  if (!a.ok) return stop("Adding your product ads", a.error, c.id);
  done.push(`${skus.length} product ad${skus.length === 1 ? "" : "s"}`);
  const t = await step("AMAZON_ADS_TARGETS_ADD", { targets: asins.map((asin) => targetBody({ asin }, { campaignId: c.id!, adGroupId: g.id! }, { bid: DEFENSE_BID })) });
  if (!t.ok) return stop("Adding your product pages as targets", t.error, c.id);
  done.push(`${asins.length} of your product page${asins.length === 1 ? "" : "s"} targeted`);
  return { status: "applied", campaignId: c.id, done };
}

/**
 * Searches to rank for (R codes, Brand Analytics) and untested suggested keywords (K codes): one Sponsored Products
 * campaign "Rocco - Rank - date" ($5 a search, $10–50/day), one ad group per product (its SKU as the product ad), each
 * search an exact keyword at the bid shown. Same steps and formats as winner campaigns (lib/create-campaign.ts, dry-run
 * checked Dec 6); every step dry-run first. Undo pauses the campaign (lib/undo.ts).
 */
export async function createRankCampaign(account: { id: string; country: string }, ps: Proposal[], key: string, now = new Date()): Promise<CreateResult> {
  const done: string[] = [];
  const rows = ps.filter((p) => p.kind === "rank" && p.skus?.[0]);
  if (!rows.length) return { status: "manual", reason: "I couldn't tell which of your products to advertise yet.", done };
  const bySku = new Map<string, Proposal[]>();
  for (const p of rows) bySku.set(p.skus![0], [...(bySku.get(p.skus![0]) ?? []), p]);
  const step = stepper(account.id, key);
  const name = `Rocco - Rank - ${now.toISOString().slice(0, 10)}`;
  const budget = rankBudget(rows.length);
  const stop = (what: string, e?: string, campaignId?: string): CreateResult => ({ status: done.length ? "failed" : "manual", reason: `${what} didn't go through (${(e ?? "").slice(0, 160)}).${done.length ? ` Done so far: ${done.join(", ")}. Finish the rest in the Ads console, or pause what was made.` : " Nothing was changed."}`, campaignId, done });
  const c = await step("AMAZON_ADS_CAMPAIGNS_ADD", { campaigns: [{ name, adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", startDateTime: now.toISOString(), marketplaceScope: "SINGLE_MARKETPLACE", marketplaces: [account.country], budgets: budgetBody(budget) }] }, "campaignId");
  if (!c.ok || !c.id) return stop("Creating the rank campaign", c.error);
  done.push(`campaign "${name}" ($${budget}/day)`);
  for (const [sku, group] of bySku) {
    const bids = group.map((p) => p.proposed ?? 0).filter((b) => b > 0);
    const defaultBid = Math.round((bids.length ? bids.reduce((a, b) => a + b, 0) / bids.length : RANK.defaultBid) * 100) / 100;
    const g = await step("AMAZON_ADS_AD_GROUPS_ADD", { adGroups: [{ campaignId: c.id, name: (group[0].adGroup || sku).slice(0, 60), adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", defaultBid }] }, "adGroupId");
    if (!g.ok || !g.id) return stop(`Adding the ad group for ${sku}`, g.error, c.id);
    const a = await step("AMAZON_ADS_ADS_ADD", { ads: [{ adProduct: "SPONSORED_PRODUCTS", adGroupId: g.id, state: "ENABLED", adType: "PRODUCT_AD", creative: { productCreative: { productCreativeSettings: { advertisedProduct: { productIdType: "SKU", productId: sku } } } } }] });
    if (!a.ok) return stop(`Adding the product ad for ${sku}`, a.error, c.id);
    const t = await step("AMAZON_ADS_TARGETS_ADD", { targets: group.map((p) => targetBody({ keyword: p.target, match: "EXACT" }, { campaignId: c.id!, adGroupId: g.id! }, { bid: p.proposed && p.proposed > 0 ? p.proposed : defaultBid })) });
    if (!t.ok) return stop(`Adding the exact keywords for ${sku}`, t.error, c.id);
    done.push(`${sku}: ${group.length} exact keyword${group.length === 1 ? "" : "s"}`);
  }
  return { status: "applied", campaignId: c.id, done };
}
