import { budgetBody, stepper, targetBody } from "./create-campaign";
import type { Competitive, Offer } from "./reseller";
import { isAsin } from "./rules/negatives";
import type { TermLite } from "./rules/terms";

/**
 * Competitors to target (Praveen, Dec 9): put this product's ad on competitor product pages where it looks like the
 * obvious choice. A shopper on a competitor's page is ready to buy in the category; an ad there with a better price
 * gives them a reason to click and to buy. So Rocco only suggests the competitors this product beats.
 *
 * v1 compares PRICE only (Amazon's competitive summary, official). Star rating and review count aren't in any
 * DataDoe action yet (asked for Amazon Ads product metadata, docs/DATADOE-APLUS-EMAIL.md); when they arrive they slot
 * into `compare()` as two more ways to win.
 *
 * Candidates: competitor ASINs shoppers already bought from through this product's ads (search-term report, ASIN
 * terms tied to the product's ad groups), plus ASINs the seller pastes (e.g. the category's top sellers).
 */

export const COMP = { maxCheck: 20, beatBy: 0.05, bid: { min: 0.3, max: 3, fallback: 0.75 }, budget: { min: 5, max: 100, start: 10 } } as const;

export interface Candidate { asin: string; from: "ads" | "you"; clicks: number; orders: number; spend: number; sales: number }
export interface Compared extends Candidate {
  /** What a shopper pays on their page (featured offer, item + shipping). Null when Amazon shows no offer. */
  theirs: number | null;
  verdict: "cheaper" | "same" | "pricier" | "unknown";
  /** One line a seller reads: "You're $12.00 cheaper (17%)". */
  why: string;
  /** Pre-ticked: this product beats them on at least one point. */
  beat: boolean;
  bid: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** The price a shopper sees: the featured offer with the biggest share, else the lowest offer, else Amazon's competitive price. */
export function shopperPrice(c: Competitive | undefined): number | null {
  if (!c) return null;
  const best = (list: Offer[]) => list.filter((o) => o.landed > 0);
  const featured = best(c.featured).sort((a, b) => (b.share ?? 0) - (a.share ?? 0))[0];
  if (featured) return featured.landed;
  const low = best(c.offers).sort((a, b) => a.landed - b.landed)[0];
  if (low) return low.landed;
  return c.competitivePrice && c.competitivePrice > 0 ? c.competitivePrice : null;
}

/** Competitor ASINs from this product's own ad data (already tied to the product), minus the seller's own ASINs. */
export function candidatesFromTerms(terms: TermLite[], own: Set<string>): Candidate[] {
  return terms
    .filter((t) => isAsin(t.t) && !own.has(t.t.toUpperCase()))
    .map((t) => ({ asin: t.t.toUpperCase(), from: "ads" as const, clicks: t.c, orders: t.o, spend: r2(t.s), sales: r2(t.sa) }))
    .sort((a, b) => b.orders - a.orders || b.clicks - a.clicks);
}

/** ASINs the seller pasted (any separator, Amazon links too), cleaned and deduped. */
export function parseAsins(text: string, own: Set<string>): string[] {
  const out = new Set<string>();
  for (const m of String(text ?? "").toUpperCase().matchAll(/(?:\/DP\/|\/PRODUCT\/|\b)([A-Z0-9]{10})\b/g)) {
    const a = m[1];
    if (/^(B0[A-Z0-9]{8}|\d{9}[\dX])$/.test(a) && !own.has(a)) out.add(a);
  }
  return [...out];
}

export function mergeCandidates(fromAds: Candidate[], pasted: string[]): Candidate[] {
  const out = new Map(fromAds.map((c) => [c.asin, c]));
  for (const a of pasted) if (!out.has(a)) out.set(a, { asin: a, from: "you", clicks: 0, orders: 0, spend: 0, sales: 0 });
  return [...out.values()].slice(0, COMP.maxCheck);
}

/** Bid for one competitor page: what its clicks cost so far, else the product's average click cost, capped. */
export function bidFor(c: Candidate, avgCpc: number | null): number {
  const own = c.clicks >= 3 && c.spend > 0 ? c.spend / c.clicks : null;
  const v = own ?? avgCpc ?? COMP.bid.fallback;
  return r2(Math.min(COMP.bid.max, Math.max(COMP.bid.min, v)));
}

/** Price only (v1). Beat = at least 5% cheaper than what the shopper sees on their page. */
export function compare(ours: number | null, c: Candidate, theirs: number | null, sym: string, avgCpc: number | null): Compared {
  const bid = bidFor(c, avgCpc);
  const $ = (n: number) => `${sym}${n.toFixed(2)}`;
  if (ours === null) return { ...c, theirs, verdict: "unknown", why: "Amazon showed no price for your product right now, so I can't compare.", beat: false, bid };
  if (theirs === null) return { ...c, theirs, verdict: "unknown", why: "No offer on their page right now (out of stock or no Buy Box).", beat: false, bid };
  const gap = theirs - ours, share = gap / theirs;
  if (share >= COMP.beatBy) return { ...c, theirs, verdict: "cheaper", why: `You're ${$(gap)} cheaper (${Math.round(share * 100)}%): ${$(ours)} vs their ${$(theirs)}.`, beat: true, bid };
  if (share > -COMP.beatBy) return { ...c, theirs, verdict: "same", why: `About the same price: ${$(ours)} vs their ${$(theirs)}.`, beat: false, bid };
  return { ...c, theirs, verdict: "pricier", why: `They're ${$(-gap)} cheaper: ${$(theirs)} vs your ${$(ours)}. Your ad would make them look like the deal.`, beat: false, bid };
}

/** Winners first (biggest price edge), then same, then the rest. */
export function rank(list: Compared[]): Compared[] {
  const o = { cheaper: 0, same: 1, unknown: 2, pricier: 3 } as const;
  const edge = (c: Compared) => (c.theirs ?? 0);
  return list.slice().sort((a, b) => o[a.verdict] - o[b.verdict] || b.orders - a.orders || edge(b) - edge(a));
}

export const campaignName = (p: { title: string; sku: string }, day: string) => `Rocco - Competitors - ${(p.title || p.sku).replace(/[^\w\s-]/g, "").trim().split(/\s+/).slice(0, 4).join(" ") || p.sku} - ${day}`;

export interface CompRecord {
  id: string; at: string; account: string; sku: string; asin: string; by: string; budget: number;
  targets: { asin: string; bid: number; why: string }[];
  campaignIds: string[]; status: "applied" | "failed" | "paused"; done: string[]; reason?: string; checkAt: string;
}

/** One product-targeting campaign: this product's ad on the chosen competitor pages. Approved by the tap; Pause = undo. */
export async function createCompetitorCampaign(account: { id: string; country: string }, p: { sku: string; title: string }, targets: { asin: string; bid: number }[], budget: number, key: string, now = new Date()): Promise<{ status: "applied" | "manual" | "failed"; reason?: string; campaignIds: string[]; done: string[] }> {
  const done: string[] = [], ids: string[] = [];
  const step = stepper(account.id, key);
  const name = campaignName(p, now.toISOString().slice(0, 10));
  const stop = (what: string, e?: string) => ({ status: done.length ? ("failed" as const) : ("manual" as const), reason: `${what} didn't go through (${(e ?? "").slice(0, 160)}).${done.length ? ` Done so far: ${done.join(", ")}. Pause what was made, or finish in the Ads console.` : " Nothing was changed."}`, campaignIds: ids, done });
  const avg = r2(targets.reduce((s, t) => s + t.bid, 0) / Math.max(1, targets.length));
  const c = await step("AMAZON_ADS_CAMPAIGNS_ADD", { campaigns: [{ name, adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", startDateTime: now.toISOString(), marketplaceScope: "SINGLE_MARKETPLACE", marketplaces: [account.country], budgets: budgetBody(budget) }] }, "campaignId");
  if (!c.ok || !c.id) return stop("Creating the competitor campaign", c.error);
  ids.push(c.id); done.push(`campaign "${name}" ($${budget}/day)`);
  const g = await step("AMAZON_ADS_AD_GROUPS_ADD", { adGroups: [{ campaignId: c.id, name: "Competitor pages", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED", defaultBid: avg || COMP.bid.fallback }] }, "adGroupId");
  if (!g.ok || !g.id) return stop("Adding the ad group", g.error);
  done.push("ad group");
  const a = await step("AMAZON_ADS_ADS_ADD", { ads: [{ adProduct: "SPONSORED_PRODUCTS", adGroupId: g.id, state: "ENABLED", adType: "PRODUCT_AD", creative: { productCreative: { productCreativeSettings: { advertisedProduct: { productIdType: "SKU", productId: p.sku } } } } }] });
  if (!a.ok) return stop("Adding the product ad", a.error);
  done.push("product ad");
  const t = await step("AMAZON_ADS_TARGETS_ADD", { targets: targets.map((x) => targetBody({ asin: x.asin }, { campaignId: c.id!, adGroupId: g.id! }, { bid: x.bid })) });
  if (!t.ok) return stop("Adding the competitor pages", t.error);
  done.push(`${targets.length} competitor page${targets.length === 1 ? "" : "s"}`);
  return { status: "applied", campaignIds: ids, done };
}
