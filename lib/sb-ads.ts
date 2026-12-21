import { randomUUID } from "node:crypto";
import { BANNED_IMAGE } from "./creative";
import { HF_VIDEO_USD_PER_SECOND } from "./higgsfield";
import type { LaunchKeyword } from "./launch";
import type { TermLite } from "./rules/terms";

/**
 * Brand ads (Dec 21, night 5): Sponsored Brands campaigns Rocco builds end to end, on official data and Amazon's
 * own API (through DataDoe) only.
 *
 *  Video ad: the seller's product photo → a 16:9 first frame with the real product in it (image studio engine) →
 *   a 15-second 1080p Higgsfield video that starts on that frame (Kling 4.5 image-to-video) → the seller watches it
 *   and says yes → DataDoe file (AD_ASSETS) → AMAZON_ADS_ASSETS_ADD (Creative Asset Library; Amazon spec-checks it,
 *   up to 6 hours for video) → SB campaign (kpi CLICKS, manual bids, daily budget, brand entity id) → ad group →
 *   video ad (one video, one ASIN, lands on the product page) → keyword targets. Pause = Undo.
 *  Product image ad: SB product collection (3–10 of the brand's ASINs, headline ≤ 32 characters, Amazon shows the
 *   product images), lands on a page listing those products. Same campaign, ad group and targets.
 *
 * Amazon rules this follows (DataDoe guides, Dec 21): brandId = the ENTITY… id from AMAZON_ADS_BRANDS_FIND
 * (brandEntityId); one DAILY budget; targets only after the ad group has an ad; SB video specs we aim for: 16:9,
 * 1920×1080, 6–45 s, MP4, product in the first frame, no letterboxing, plays muted (no text burned in, so no claims).
 * Sponsored Brands needs Brand Registry.
 */
export const SB = {
  seconds: 15,
  /** first frame: up to 2 tries of one 2K image (~$0.134 each) */
  frameUsd: 0.27,
  budget: 20,
  maxKeywords: 15,
  /** SB clicks convert a little below SP: assume 6% when the product has under 30 clicks of history. */
  cvr: 0.06,
  targetAcos: 0.3,
  floor: 0.25,
  cap: 3,
  /** Videos per account per calendar month in plans that include Brand ads. Price of extras: Praveen to decide. */
  videosPerMonth: 2,
  headlineMax: 32,
} as const;

/** What one video costs Rocco to make (first frame + 15 s at 1080p): ≈ $3.23. */
export const videoCostUsd = (seconds: number = SB.seconds) => Math.round((SB.frameUsd + seconds * HF_VIDEO_USD_PER_SECOND) * 100) / 100;

export type SbStage = "frame" | "video" | "ready" | "uploading" | "checking" | "building" | "live" | "paused" | "failed";
export interface SbConcept { id: string; name: string; why: string; frame: string; motion: string }
export interface SbKeyword { keyword: string; match: "EXACT" | "BROAD"; bid: number; why: string }
export interface SbAd {
  id: string; at: string; account: string; sku: string; asin: string; title: string; by: string;
  format: "video" | "collection";
  stage: SbStage;
  concept?: SbConcept;
  /** collection: the ASINs shown and the headline */
  asins?: string[]; headline?: string; brand?: string;
  frameUrl?: string; videoRequestId?: string; videoUrl?: string;
  fileId?: string; assetActionId?: string; assetId?: string; assetVersion?: string; brandEntityId?: string;
  campaignId?: string; adGroupId?: string;
  keywords: SbKeyword[]; budget: number; ceiling: number;
  done: string[]; error?: string; checkAt?: string; updatedAt?: string;
}

export function newSbAd(o: Omit<SbAd, "id" | "at" | "done" | "keywords" | "budget" | "ceiling"> & Partial<Pick<SbAd, "keywords" | "budget" | "ceiling">>): SbAd {
  return { id: randomUUID(), at: new Date().toISOString(), done: [], keywords: [], budget: SB.budget, ceiling: SB.floor, ...o };
}

/** Videos made for this account this calendar month (counted when a video starts rendering). */
export function videosThisMonth(list: SbAd[], account: string, now = new Date()): number {
  const m = now.toISOString().slice(0, 7);
  return list.filter((a) => a.account === account && a.format === "video" && a.at.slice(0, 7) === m && (a.videoRequestId || a.videoUrl)).length;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The bid ceiling for a Sponsored Brands click, worked backwards: price × conversion rate × target ACoS.
 * Conversion = the product's own (orders ÷ clicks) once it has 30+ clicks, else 6%. Target ACoS = 30% or 80% of
 * break-even, whichever is lower. $38 with no history → 38 × 0.06 × 0.30 = $0.68.
 */
export function sbCeiling(o: { price?: number; breakevenAcos?: number | null; clicks?: number; orders?: number }): { ceiling: number; cvr: number; acos: number } {
  const cvr = (o.clicks ?? 0) >= 30 ? Math.max(0.02, Math.min(0.3, (o.orders ?? 0) / (o.clicks ?? 1))) : SB.cvr;
  const be = o.breakevenAcos && o.breakevenAcos > 0 && o.breakevenAcos < 1 ? o.breakevenAcos : undefined;
  const acos = be ? Math.min(SB.targetAcos, r2(be * 0.8)) : SB.targetAcos;
  const raw = o.price && o.price > 0 ? o.price * cvr * acos : 0.6;
  return { ceiling: r2(Math.min(SB.cap, Math.max(SB.floor, raw))), cvr: r2(cvr), acos };
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();

/**
 * Keywords for the brand ad, best first:
 *  1. searches that already sold this product in your ads (orders > 0): exact, bid = min(ceiling, what you pay now × 1.1)
 *  2. Amazon's suggested keywords for this ASIN: broad for the top 5, exact for the rest, at Amazon's suggested bid
 *     capped by the ceiling.
 * Competitor brand names and ASIN-like strings are skipped (brand ads on a rival's name rarely pay and invite disputes).
 */
export function sbKeywords(o: { terms: TermLite[]; suggested: LaunchKeyword[]; ceiling: number; avoid?: string[]; max?: number }): SbKeyword[] {
  const avoid = (o.avoid ?? []).map(norm).filter((x) => x.length > 2);
  const bad = (k: string) => !k || /\bb0[a-z0-9]{8}\b/i.test(k) || avoid.some((a) => k.includes(a)) || k.split(" ").length > 6;
  const out: SbKeyword[] = [];
  const seen = new Set<string>();
  const add = (k: SbKeyword) => { const n = norm(k.keyword); if (bad(n) || seen.has(n)) return; seen.add(n); out.push({ ...k, keyword: n }); };
  for (const t of [...o.terms].filter((t) => t.o > 0).sort((a, b) => b.o - a.o || b.sa - a.sa)) {
    const cpc = t.c > 0 ? t.s / t.c : o.ceiling;
    add({ keyword: t.t, match: "EXACT", bid: r2(Math.max(SB.floor, Math.min(o.ceiling, cpc * 1.1))), why: `sold ${t.o} in your ads` });
  }
  const sug = [...o.suggested].sort((a, b) => a.rank - b.rank);
  sug.forEach((k, i) => add({ keyword: k.keyword, match: i < 5 ? "BROAD" : "EXACT", bid: r2(Math.max(SB.floor, Math.min(o.ceiling, (i < 5 ? k.broad : k.exact) || o.ceiling))), why: "Amazon suggests it for this product" }));
  return out.slice(0, o.max ?? SB.maxKeywords);
}

/**
 * Three video ideas from the listing. Each first frame keeps the seller's real product (the photo is the reference),
 * 16:9, product clearly visible from the first second, no words on screen (plays muted, and burned-in text is where
 * claims creep in), no other brands. The motion prompt is one steady, simple move: what AI video does well.
 */
export function videoConcepts(l: { title: string; bullets?: string[] }): SbConcept[] {
  const name = l.title.split(/[,|(–-]/)[0].trim().slice(0, 80) || "the product";
  const benefit = (l.bullets ?? []).map((b) => b.split(/[:.–-]/)[0].trim()).find((b) => b.length > 3 && b.length < 60) ?? "how it's used";
  const base = "Photorealistic commercial product video frame, 16:9 landscape, the exact product from the reference photo, same shape, colors and label, sharp and fully in frame, soft natural light, no text, no words, no logos other than the product's own, no people's faces in close-up";
  const keep = "The product stays the same object the whole time: same shape, label and color. No text appears. No morphing.";
  return [
    { id: "hero", name: "Hero reveal", why: "Stops the scroll: the product is the star from the first frame.", frame: `${base}. ${name} on a clean surface that fits where it's used, warm background, room on the left.`, motion: `Slow cinematic push-in and gentle orbit around ${name}, light sweeps across it. ${keep}` },
    { id: "use", name: "In use", why: "Shows the moment it's used, so shoppers picture owning it.", frame: `${base}. ${name} being used in a real home setting, hands interacting with it, the product in the center.`, motion: `Hands use ${name} naturally (${benefit.toLowerCase()}), camera holds steady with a slight drift. ${keep}` },
    { id: "detail", name: "Close-up details", why: "Shows the quality up close: texture, build, what's inside.", frame: `${base}. Macro close-up of ${name}, shallow depth of field, premium feel.`, motion: `Slow macro slide along ${name} showing its details, then pull back to show the whole product. ${keep}` },
  ];
}

/** A seller-edited idea must stay inside Amazon's image rules (no badges, claims, prices, other brands). */
export function conceptProblem(c: Pick<SbConcept, "frame" | "motion">): string | null {
  for (const p of [c.frame, c.motion]) {
    if (p.trim().length < 20) return "Describe the scene in a sentence or two.";
    if (p.length > 2000) return "That description is too long.";
    const m = p.match(BANNED_IMAGE);
    if (m) return `Amazon doesn't allow "${m[0]}" in ads. Take it out and try again.`;
  }
  return null;
}

/** Headline for a product collection ad: Amazon's 32-character limit, no claims Amazon rejects. */
export function headlineProblem(h: string): string | null {
  const t = h.trim();
  if (!t) return null; // Amazon writes one when it's empty
  if (t.length > SB.headlineMax) return `Headlines are ${SB.headlineMax} characters at most (this one is ${t.length}).`;
  if (/\b(#1|best ?seller|number one|cheapest|guaranteed|free shipping|sale|% off)\b/i.test(t) || /!{2,}|[A-Z]{6,}/.test(t)) return "Amazon rejects claims like #1, best seller, sale or all caps in headlines.";
  return null;
}

// ---- Amazon request bodies (DataDoe Amazon Ads API v1 format) ----

const budgetBody = (value: number) => [{ budgetType: "MONETARY", recurrenceTimePeriod: "DAILY", budgetValue: { monetaryBudgetValue: { monetaryBudget: { value } } } }];

export function sbCampaignBody(o: { name: string; budget: number; brandEntityId: string; country: string; start: string }) {
  return { campaigns: [{ name: o.name, adProduct: "SPONSORED_BRANDS", state: "ENABLED", startDateTime: o.start, marketplaceScope: "SINGLE_MARKETPLACE", marketplaces: [o.country], brandId: o.brandEntityId, kpi: "CLICKS", bidStrategy: "MANUAL", smartDefault: "MANUAL", budgets: budgetBody(o.budget) }] };
}
export function sbAdGroupBody(o: { campaignId: string; name: string; bid: number }) {
  return { adGroups: [{ campaignId: o.campaignId, name: o.name, adProduct: "SPONSORED_BRANDS", state: "ENABLED", defaultBid: o.bid }] };
}
export function sbVideoAdBody(o: { adGroupId: string; name: string; asin: string; assetId: string; assetVersion: string }) {
  return { ads: [{ adGroupId: o.adGroupId, adProduct: "SPONSORED_BRANDS", adType: "COMPONENT", name: o.name, state: "ENABLED", creative: { componentCreative: { productVideoSettings: { products: [{ productIdType: "ASIN", productId: o.asin }], videos: [{ assetId: o.assetId, assetVersion: o.assetVersion }] } } } }] };
}
export function sbCollectionAdBody(o: { adGroupId: string; name: string; brand: string; headline?: string; asins: string[] }) {
  const s: Record<string, unknown> = { brand: o.brand.slice(0, 30), products: o.asins.slice(0, 10).map((a) => ({ productIdType: "ASIN", productId: a })), landingPage: { landingPageType: "ASIN_LIST" } };
  if (o.headline?.trim()) s.headlines = [o.headline.trim().slice(0, SB.headlineMax)];
  return { ads: [{ adGroupId: o.adGroupId, adProduct: "SPONSORED_BRANDS", adType: "COMPONENT", name: o.name, state: "ENABLED", creative: { componentCreative: { productCollectionSettings: s } } }] };
}
export function sbTargetsBody(o: { campaignId: string; adGroupId: string; keywords: SbKeyword[] }) {
  return { targets: o.keywords.map((k) => ({ campaignId: o.campaignId, adGroupId: o.adGroupId, adProduct: "SPONSORED_BRANDS", negative: false, state: "ENABLED", bid: k.bid, targetType: "KEYWORD", targetDetails: { keywordTarget: { keyword: k.keyword, matchType: k.match } } })) };
}
export const sbPauseBody = (campaignId: string) => ({ campaigns: [{ campaignId, state: "PAUSED" }] });

/** Brand entity id (ENTITY…) from an AMAZON_ADS_BRANDS_FIND result. */
export function brandEntityOf(result: unknown): { id: string; name?: string } | null {
  const walk = (x: unknown): { id: string; name?: string } | null => {
    if (!x || typeof x !== "object") return null;
    if (Array.isArray(x)) { for (const v of x) { const r = walk(v); if (r) return r; } return null; }
    const o = x as Record<string, unknown>;
    if (typeof o.brandEntityId === "string" && /^ENTITY/i.test(o.brandEntityId)) return { id: o.brandEntityId, name: typeof o.brandRegistryName === "string" ? o.brandRegistryName : typeof o.name === "string" ? o.name : undefined };
    for (const v of Object.values(o)) { const r = walk(v); if (r) return r; }
    return null;
  };
  return walk(result);
}

/** assetId + assetVersion + spec-check issues from an AMAZON_ADS_ASSETS_ADD result. */
export function assetOf(result: unknown): { assetId?: string; assetVersion?: string; issues: string[] } {
  const items = ((result as { items?: unknown[] } | undefined)?.items ?? []) as Record<string, unknown>[];
  const it = items[0] ?? (result as Record<string, unknown> | undefined) ?? {};
  const issues = Array.isArray(it.issues) ? (it.issues as unknown[]).map((i) => (typeof i === "string" ? i : String((i as { message?: unknown })?.message ?? JSON.stringify(i)))).slice(0, 5) : [];
  return { assetId: typeof it.assetId === "string" ? it.assetId : undefined, assetVersion: typeof it.assetVersion === "string" ? it.assetVersion : typeof it.version === "string" ? it.version : undefined, issues };
}

/** Plain words for each stage (dashboard). */
export const STAGE_TEXT: Record<SbStage, string> = {
  frame: "Making the first frame from your product photo",
  video: "Higgsfield is rendering the video (usually 2–6 minutes)",
  ready: "Ready to watch. Nothing is in Amazon yet.",
  uploading: "Sending the video to Amazon's ad library",
  checking: "Amazon is checking the video (it can take up to 6 hours; you can close this page)",
  building: "Building the campaign in Amazon",
  live: "Live in Amazon",
  paused: "Paused in Amazon",
  failed: "Didn't finish",
};
