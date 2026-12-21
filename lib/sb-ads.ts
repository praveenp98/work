import { randomUUID } from "node:crypto";
import { amazonError, doeHeaders, findId, runAction, waitForAction } from "./datadoe";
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
  /** Videos per account per calendar month in plans that include Brand ads (Hire Rocco, Rocco Agency). */
  videosPerMonth: 2,
  /** One extra video, one time ($10: about $3.23 to make + about $0.80 Dodo fees, about 60% kept, the house rule for add-ons). Decided Dec 21. */
  extraVideoCents: 1000,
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
  /** Made with a paid extra-video credit (not one of the month's included videos). */
  extra?: boolean;
}

export function newSbAd(o: Omit<SbAd, "id" | "at" | "done" | "keywords" | "budget" | "ceiling"> & Partial<Pick<SbAd, "keywords" | "budget" | "ceiling">>): SbAd {
  return { id: randomUUID(), at: new Date().toISOString(), done: [], keywords: [], budget: SB.budget, ceiling: SB.floor, ...o };
}

/** A video counts once it started rendering; one that failed to render is on Rocco, not the seller. */
const counts = (a: SbAd) => a.format === "video" && !!(a.videoRequestId || a.videoUrl) && !(a.stage === "failed" && !a.videoUrl);

/** Included videos used for this account this calendar month (paid extras don't count here). */
export function videosThisMonth(list: SbAd[], account: string, now = new Date()): number {
  const m = now.toISOString().slice(0, 7);
  return list.filter((a) => a.account === account && !a.extra && a.at.slice(0, 7) === m && counts(a)).length;
}

/** Paid extra videos left for the workspace (any account, never expire): payments bought minus extras used. */
export function extraVideosLeft(paid: string[] | undefined, list: SbAd[]): number {
  return Math.max(0, (paid?.length ?? 0) - list.filter((a) => a.extra && counts(a)).length);
}

/** Next video: an included one, a paid extra, or none (buy one). */
export function nextVideo(list: SbAd[], account: string, paid: string[] | undefined, now = new Date()): "included" | "extra" | null {
  if (videosThisMonth(list, account, now) < SB.videosPerMonth) return "included";
  return extraVideosLeft(paid, list) > 0 ? "extra" : null;
}

/** +1 extra video per succeeded payment; taken back on refund or dispute (same rule as makeovers). */
export function applyVideoPayment(ws: { brandVideos?: { paid: string[] } }, paymentId: string, ok: boolean): void {
  const v = (ws.brandVideos ??= { paid: [] });
  const paid = v.paid.filter((p) => p !== paymentId);
  v.paid = ok ? [...paid, paymentId] : paid;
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

// ---- Amazon steps (server only) ----

const DOE = () => (process.env.DATADOE_API_URL || "https://api.datadoe.com/api/v1").replace(/\/$/, "");

/** Brand entity id for this Amazon Ads account (AMAZON_ADS_BRANDS_FIND, a read). */
export async function findBrand(accountId: string, key: string): Promise<{ id: string; name?: string } | null> {
  const r = await runAction(accountId, "AMAZON_ADS_BRANDS_FIND", {}, { idempotencyKey: key }).catch(() => null);
  if (!r?.ok || !r.id) return null;
  const fin = await waitForAction(r.id, 12);
  return fin ? brandEntityOf(fin.result) : null;
}

type FileReply = { file?: { id?: string; status?: string }; id?: string; uploadUrl?: string; status?: string; message?: unknown } | null;

/** Put the video into DataDoe as an AD_ASSETS file: by URL first, else upload the bytes to DataDoe's upload URL. */
export async function videoFile(accountId: string, url: string, name: string): Promise<{ ok: boolean; fileId?: string; error?: string }> {
  const nm = name.replace(/[^\w.-]+/g, "-").slice(0, 80) + ".mp4";
  const base = { name: nm, group: "AD_ASSETS", type: "MP4", sellerOrVendorId: accountId, ttlHours: 24 };
  const byUrl = await fetch(`${DOE()}/files`, { method: "POST", headers: doeHeaders(), cache: "no-store", body: JSON.stringify({ ...base, sourceUrl: url }) }).catch(() => null);
  let j = (await byUrl?.json().catch(() => null)) as FileReply;
  let id = byUrl?.ok ? j?.file?.id ?? j?.id : undefined;
  if (!id) {
    const bytes = await fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (!bytes) return { ok: false, error: "Couldn't read the video file to send it to Amazon." };
    const mk = await fetch(`${DOE()}/files`, { method: "POST", headers: doeHeaders(), cache: "no-store", body: JSON.stringify({ ...base, uploadMode: "UPLOAD_URL" }) }).catch(() => null);
    j = (await mk?.json().catch(() => null)) as FileReply;
    id = j?.file?.id ?? j?.id;
    if (!mk?.ok || !id || !j?.uploadUrl) return { ok: false, error: `DataDoe didn't take the video${j?.message ? `: ${String(j.message).slice(0, 160)}` : "."}` };
    const put = await fetch(j.uploadUrl, { method: "PUT", headers: { "content-type": "video/mp4" }, body: bytes }).catch(() => null);
    if (!put?.ok) return { ok: false, error: "Uploading the video to DataDoe failed. Try again." };
  }
  for (let i = 0; i < 40; i++) {
    const f = (await fetch(`${DOE()}/files/${id}`, { headers: doeHeaders(false), cache: "no-store" }).then((x) => x.json()).catch(() => null)) as FileReply;
    const st = f?.status ?? f?.file?.status;
    if (st === "UPLOADED") return { ok: true, fileId: id };
    if (st === "EXPIRED" || st === "FAILED") break;
    await new Promise((res) => setTimeout(res, 2000));
  }
  return { ok: false, error: "DataDoe couldn't fetch the video in time. Try again." };
}

/** Start the asset upload (AMAZON_ADS_ASSETS_ADD). Amazon spec-checks the video; that can take hours, so we poll later. */
export async function startAsset(accountId: string, a: { fileId: string; name: string; asin: string; brandEntityId: string }, key: string): Promise<{ ok: boolean; actionId?: string; error?: string }> {
  const details = { assets: [{ fileId: a.fileId, name: a.name.slice(0, 200), assetType: "VIDEO", asins: [a.asin], brandEntityId: a.brandEntityId, tags: ["rocco"] }] };
  const dry = await runAction(accountId, "AMAZON_ADS_ASSETS_ADD", details, { dryRun: true });
  if (!dry.ok) return { ok: false, error: `Amazon's check said no: ${dry.error}` };
  const live = await runAction(accountId, "AMAZON_ADS_ASSETS_ADD", details, { idempotencyKey: key });
  return live.ok && live.id ? { ok: true, actionId: live.id } : { ok: false, error: live.error ?? "DataDoe didn't start the upload." };
}

/** One check of the asset upload: done (assetId), still checking, or rejected with Amazon's issues. */
export async function checkAsset(actionId: string): Promise<{ state: "done" | "checking" | "failed"; assetId?: string; assetVersion?: string; error?: string }> {
  const fin = await waitForAction(actionId, 1);
  if (!fin) return { state: "checking" };
  const a = assetOf(fin.result);
  if (/FAIL|ERROR|REJECT|CANCEL/i.test(fin.status) || !a.assetId) return { state: "failed", error: a.issues.length ? `Amazon's video check: ${a.issues.join("; ")}` : amazonError(fin) };
  return { state: "done", assetId: a.assetId, assetVersion: a.assetVersion ?? "version_v1" };
}

/** Campaign → ad group → ad → keywords. Each step dry-run first. Stops and says what's done if a step fails. */
export async function buildSbCampaign(account: { id: string; country: string }, ad: SbAd, key: string, now = new Date()): Promise<{ ok: boolean; campaignId?: string; adGroupId?: string; done: string[]; error?: string }> {
  const done: string[] = [];
  const step = async (type: string, details: Record<string, unknown>, idKey?: string): Promise<{ ok: boolean; id?: string; error?: string }> => {
    const dry = await runAction(account.id, type, details, { dryRun: true });
    if (!dry.ok) return { ok: false, error: `checked first, rejected: ${dry.error}` };
    const live = await runAction(account.id, type, details, { idempotencyKey: `${key}:${type}` });
    if (!live.ok || !live.id) return { ok: false, error: live.error ?? "no action id" };
    const fin = await waitForAction(live.id);
    if (!fin || /FAIL|ERROR|REJECT|CANCEL/i.test(fin.status)) return { ok: false, error: fin ? amazonError(fin) : "Amazon didn't answer in time" };
    return { ok: true, id: idKey ? findId(fin.result, idKey) : live.id };
  };
  const short = (ad.title.split(/[,|(]/)[0] || ad.sku).trim().slice(0, 40);
  const kind = ad.format === "video" ? "Video" : "Products";
  const name = `Rocco - Brand ${kind} - ${short} - ${now.toISOString().slice(0, 10)}`;
  const stop = (what: string, e?: string, ids: { campaignId?: string; adGroupId?: string } = {}) => ({ ok: false, ...ids, done, error: `${what} didn't go through (${(e ?? "").slice(0, 180)}).${done.length ? ` Done so far: ${done.join(", ")}.` : ""}` });
  const c = await step("AMAZON_ADS_CAMPAIGNS_ADD", sbCampaignBody({ name, budget: ad.budget, brandEntityId: ad.brandEntityId ?? "", country: account.country, start: now.toISOString() }), "campaignId");
  if (!c.ok || !c.id) return stop("Creating the campaign", c.error);
  done.push(`campaign "${name}" ($${ad.budget}/day)`);
  const g = await step("AMAZON_ADS_AD_GROUPS_ADD", sbAdGroupBody({ campaignId: c.id, name: `${kind} ad`, bid: ad.ceiling }), "adGroupId");
  if (!g.ok || !g.id) return stop("Adding the ad group", g.error, { campaignId: c.id });
  done.push("ad group");
  const body = ad.format === "video"
    ? sbVideoAdBody({ adGroupId: g.id, name: `${short} video`, asin: ad.asin, assetId: ad.assetId ?? "", assetVersion: ad.assetVersion ?? "" })
    : sbCollectionAdBody({ adGroupId: g.id, name: `${short} products`, brand: ad.brand ?? short, headline: ad.headline, asins: ad.asins ?? [ad.asin] });
  const a = await step("AMAZON_ADS_ADS_ADD", body);
  if (!a.ok) return stop("Adding the ad", a.error, { campaignId: c.id, adGroupId: g.id });
  done.push(ad.format === "video" ? "video ad" : "product image ad");
  if (ad.keywords.length) {
    const t = await step("AMAZON_ADS_TARGETS_ADD", sbTargetsBody({ campaignId: c.id, adGroupId: g.id, keywords: ad.keywords }));
    if (!t.ok) return stop("Adding the keywords", t.error, { campaignId: c.id, adGroupId: g.id });
    done.push(`${ad.keywords.length} keywords`);
  }
  return { ok: true, campaignId: c.id, adGroupId: g.id, done };
}

export async function pauseSb(accountId: string, campaignId: string, key: string): Promise<{ ok: boolean; error?: string }> {
  const r = await runAction(accountId, "AMAZON_ADS_CAMPAIGNS_UPDATE", sbPauseBody(campaignId), { idempotencyKey: key });
  if (!r.ok || !r.id) return { ok: false, error: r.error };
  const fin = await waitForAction(r.id, 15);
  return fin && !/FAIL|ERROR|REJECT/i.test(fin.status) ? { ok: true } : { ok: false, error: fin ? amazonError(fin) : "Amazon didn't answer in time." };
}
