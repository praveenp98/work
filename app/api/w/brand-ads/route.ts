import { NextResponse } from "next/server";
import { asPerson } from "@/lib/amazon/approve";
import { hasAccess, isAudit } from "@/lib/access";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { datadoeOn } from "@/lib/datadoe";
import { generateImage, geminiOn } from "@/lib/gemini";
import { higgsfieldOn, submitVideo, videoStatus } from "@/lib/higgsfield";
import { allow } from "@/lib/human";
import { storeImage } from "@/lib/image-store";
import { suggestKeywords } from "@/lib/launch";
import { fetchListings } from "@/lib/listings";
import { extraVideoUrl } from "@/lib/payments";
import { refusal } from "@/lib/plan-gate";
import { SITE } from "@/lib/site";
import type { TermLite } from "@/lib/rules/terms";
import { buildSbCampaign, checkAsset, conceptProblem, findBrand, headlineProblem, newSbAd, pauseSb, SB, sbCeiling, sbKeywords, startAsset, videoConcepts, extraVideosLeft, nextVideo, videoCostUsd, videoFile, videosThisMonth, type SbAd, type SbConcept, type SbKeyword } from "@/lib/sb-ads";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { adGroupMap, termsForProduct } from "@/lib/term-products";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Brand ads (lib/sb-ads.ts, docs/BRAND-ADS.md): Sponsored Brands video and product image ads, end to end.
 *  { op: "plan", sku }                                  listing, brand, keywords + bids, 3 video ideas (reads only)
 *  { op: "video", sku, concept, photo }                 first frame (16:9, real product) → Higgsfield 15 s video
 *  { op: "status", id }                                 video rendering / Amazon's video check → builds the campaign when it passes
 *  { op: "launch", id, keywords, budget }               the seller's yes on a video: upload → Amazon check → campaign
 *  { op: "collection", sku, asins, headline, keywords, budget }   product image ad, built now
 *  { op: "pause", id }                                  Undo: pause the campaign
 */
export const maxDuration = 300;

type Body = { t?: string; account?: string; op?: string; sku?: string; id?: string; concept?: Partial<SbConcept>; photo?: string; keywords?: unknown; budget?: unknown; asins?: unknown; headline?: string };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws) && !(isAudit(ws) && b.op === "plan")) return NextResponse.json(isAudit(ws) ? { ok: false, audit: true, error: AUDIT_READ_ONLY } : { ok: false, error: "Hire Rocco to make brand ads." }, { status: 402 });
  { const no = refusal(ws, "ads"); if (no) return NextResponse.json(no.body, { status: no.status }); }
  if (!datadoeOn()) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account);
  if (!account) return NextResponse.json({ ok: false, error: "Pick an Amazon account." }, { status: 400 });
  if (account.ads === false) return NextResponse.json({ ok: false, error: "Connect your Amazon Ads account first (Connect page)." }, { status: 400 });
  if (!allow(`brandads:${ws.id}`, 80, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });
  const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";
  const list: SbAd[] = ws.amazon?.brandAds ?? [];
  const save = async () => { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), brandAds: list.slice(-100) }; await store.saveWorkspace(ws); };
  const products = ws.amazon?.products?.[account.id]?.items ?? [];
  const day = new Date().toISOString().slice(0, 10);
  const buyVideo = () => extraVideoUrl(ws.id, `${SITE.url}/w/${b.t}/brand-ads?paid=1`);

  if (b.op === "plan") {
    const p = products.find((x) => x.sku === b.sku);
    if (!p?.asin) return NextResponse.json({ ok: false, error: "Which product? (It needs an ASIN in the profit data.)" }, { status: 400 });
    const [lr, brand, sug] = await Promise.all([
      fetchListings(account.id, [p.sku]),
      findBrand(account.id, `rocco:${ws.id}:sbbrand:${account.id}:${day}`),
      suggestKeywords(account.id, p.asin, `rocco:${ws.id}:sbrec:${p.asin}:${day}`),
    ]);
    const l = lr.listings[0];
    if (!brand) return NextResponse.json({ ok: false, noBrand: true, error: "Amazon shows no registered brand on this ads account. Sponsored Brands ads need Brand Registry (Seller Central → Brands)." });
    const terms = ((await store.listSnapshots(ws.id, { brand: account.name, kind: "sp_search_term", limit: 1 }))[0]?.extra?.terms ?? []) as TermLite[];
    const mine = termsForProduct(terms, [p.sku, p.asin], await adGroupMap(store, ws, account.id));
    const clicks = mine.terms.reduce((a, t) => a + t.c, 0), orders = mine.terms.reduce((a, t) => a + t.o, 0);
    const price = p.units > 0 ? p.sales / p.units : undefined;
    const bid = sbCeiling({ price, breakevenAcos: p.breakevenAcos, clicks, orders });
    const keywords = sbKeywords({ terms: mine.terms, suggested: sug.keywords, ceiling: bid.ceiling });
    const others = products.filter((x) => x.asin && x.asin !== p.asin && x.units > 0).sort((a, z) => z.sales - a.sales).slice(0, 9).map((x) => ({ sku: x.sku, asin: x.asin!, title: x.title ?? x.sku }));
    return NextResponse.json({
      ok: true, product: { sku: p.sku, asin: p.asin, title: l?.title ?? p.title ?? p.sku, price }, brand,
      photos: (l?.images ?? []).slice(0, 7), concepts: videoConcepts({ title: l?.title ?? p.title ?? p.sku, bullets: l?.bullets }),
      keywords, bid: { ...bid, clicks, orders }, budget: SB.budget, others,
      video: { possible: higgsfieldOn() && geminiOn(), used: videosThisMonth(list, account.id), included: SB.videosPerMonth, extraLeft: extraVideosLeft(ws.brandVideos?.paid, list), extraPrice: SB.extraVideoCents / 100, buyUrl: buyVideo(), seconds: SB.seconds, cost: videoCostUsd() },
      ads: list.filter((a) => a.account === account.id && a.sku === p.sku).slice(-10),
      warn: sug.ok ? undefined : "Amazon didn't give keyword suggestions right now, so only searches from your own ads are listed.",
    });
  }

  if (b.op === "video") {
    const p = products.find((x) => x.sku === b.sku);
    if (!p?.asin) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!higgsfieldOn() || !geminiOn()) return NextResponse.json({ ok: false, error: "Video making isn't switched on yet. Product image ads work now." }, { status: 400 });
    const slot = nextVideo(list, account.id, ws.brandVideos?.paid);
    if (!slot) { const buy = buyVideo(); return NextResponse.json({ ok: false, buyUrl: buy, error: `You've made this month's ${SB.videosPerMonth} brand videos for this account. ${buy ? `One more is $${SB.extraVideoCents / 100}, or` : "More next month, or"} use a product image ad now.` }, { status: 402 }); }
    const c = b.concept ?? {};
    const concept: SbConcept = { id: String(c.id ?? "custom").slice(0, 20), name: String(c.name ?? "Your idea").slice(0, 60), why: String(c.why ?? "").slice(0, 200), frame: String(c.frame ?? ""), motion: String(c.motion ?? "") };
    const problem = conceptProblem(concept);
    if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
    const photo = String(b.photo ?? "");
    if (!/^https:\/\//.test(photo)) return NextResponse.json({ ok: false, error: "Pick a photo of the product first." }, { status: 400 });
    if (!(await spend(store, ws, "images", 2))) return NextResponse.json({ ok: false, error: LIMIT_MSG.images }, { status: 429 });
    const ad = newSbAd({ account: account.id, sku: p.sku, asin: p.asin, title: p.title ?? p.sku, by, format: "video", stage: "frame", concept, ...(slot === "extra" ? { extra: true } : {}) });
    let frame: string | null = null, err = "";
    for (let i = 0; i < 2 && !frame; i++) {
      const g = await generateImage({ prompt: concept.frame, negative: "text, words, letters, watermark, logo, badge, price, star rating, extra products, distorted product", refs: [photo], aspect: "16:9", size: "2K" });
      if (g.ok && g.images[0]) frame = await storeImage(ws.id, g.images[0].data, g.images[0].mimeType, "sb");
      else err = g.error ?? "The first frame didn't render.";
    }
    if (!frame) { Object.assign(ad, { stage: "failed", error: `${err} Nothing was charged to Amazon.` }); list.push(ad); await save(); return NextResponse.json({ ok: false, ad, error: ad.error }); }
    ad.frameUrl = frame;
    const v = await submitVideo({ imageUrl: frame, prompt: concept.motion, seconds: SB.seconds, key: `rocco-sb-${ad.id}` });
    Object.assign(ad, v.status === "failed" || v.status === "nsfw" ? { stage: "failed", error: v.error } : { stage: v.video ? "ready" : "video", videoRequestId: v.requestId, ...(v.video ? { videoUrl: v.video } : {}) });
    ad.updatedAt = new Date().toISOString();
    list.push(ad); await save();
    trackServer(ws.id, "sb_video", { ok: ad.stage !== "failed" });
    return NextResponse.json({ ok: ad.stage !== "failed", ad, error: ad.error });
  }

  const ad = b.id ? list.find((a) => a.id === b.id && a.account === account.id) : undefined;

  if (b.op === "status") {
    if (!ad) return NextResponse.json({ ok: false, error: "That ad isn't here any more." }, { status: 404 });
    if (ad.stage === "video" && ad.videoRequestId) {
      const v = await videoStatus(ad.videoRequestId);
      if (v.status === "completed" && v.video) Object.assign(ad, { stage: "ready", videoUrl: v.video });
      else if (v.status === "failed" || v.status === "nsfw" || v.status === "canceled") Object.assign(ad, { stage: "failed", error: v.error ?? "The video didn't render." });
    } else if (ad.stage === "checking" && ad.assetActionId) {
      const a = await checkAsset(ad.assetActionId);
      if (a.state === "failed") Object.assign(ad, { stage: "failed", error: a.error });
      if (a.state === "done") {
        Object.assign(ad, { assetId: a.assetId, assetVersion: a.assetVersion, stage: "building" });
        ad.done.push("video passed Amazon's check");
        await save();
        const r = await asPerson(store, ws, () => buildSbCampaign({ id: account.id, country: account.country }, ad, `rocco:${ws.id}:sb:${ad.id}`));
        Object.assign(ad, { campaignId: r.campaignId, adGroupId: r.adGroupId, done: [...ad.done, ...r.done], stage: r.ok ? "live" : "failed", ...(r.ok ? { checkAt: new Date(Date.now() + 14 * 86_400_000).toISOString(), error: undefined } : { error: r.error }) });
      }
    }
    ad.updatedAt = new Date().toISOString();
    await save();
    return NextResponse.json({ ok: ad.stage !== "failed", ad, error: ad.error });
  }

  const pickKeywords = (fallback: SbKeyword[]): SbKeyword[] => {
    const raw = Array.isArray(b.keywords) ? (b.keywords as Partial<SbKeyword>[]) : fallback;
    return raw.map((k) => ({ keyword: String(k.keyword ?? "").toLowerCase().trim().slice(0, 80), match: k.match === "BROAD" ? "BROAD" as const : "EXACT" as const, bid: Math.max(SB.floor, Math.min(SB.cap, Number(k.bid) || SB.floor)), why: String(k.why ?? "").slice(0, 80) })).filter((k) => k.keyword).slice(0, SB.maxKeywords);
  };
  const budgetOf = () => Math.max(10, Math.min(200, Math.round(Number(b.budget) || SB.budget)));
  const brandOrStop = async () => findBrand(account.id, `rocco:${ws.id}:sbbrand:${account.id}:${day}`);

  if (b.op === "launch") {
    if (!ad || ad.format !== "video") return NextResponse.json({ ok: false, error: "Which video?" }, { status: 400 });
    if (ad.stage !== "ready" || !ad.videoUrl) return NextResponse.json({ ok: false, error: "The video isn't ready yet." }, { status: 400 });
    if (!(await spend(store, ws, "campaigns", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.campaigns }, { status: 429 });
    const brand = await brandOrStop();
    if (!brand) return NextResponse.json({ ok: false, error: "Amazon shows no registered brand on this ads account (Brand Registry needed)." });
    Object.assign(ad, { keywords: pickKeywords(ad.keywords), budget: budgetOf(), brandEntityId: brand.id, stage: "uploading" });
    const p = products.find((x) => x.sku === ad.sku);
    ad.ceiling = sbCeiling({ price: p && p.units > 0 ? p.sales / p.units : undefined, breakevenAcos: p?.breakevenAcos }).ceiling;
    await save();
    trackServer(ws.id, "job_approved", { kind: "sb_video", mode: "create", changes: ad.keywords.length });
    const r = await asPerson(store, ws, async () => {
      const f = await videoFile(account.id, ad.videoUrl!, `rocco-${ad.sku}-${ad.id.slice(0, 8)}`);
      if (!f.ok || !f.fileId) return { ok: false, error: f.error };
      ad.fileId = f.fileId; ad.done.push("video sent to DataDoe");
      const s = await startAsset(account.id, { fileId: f.fileId, name: `Rocco ${ad.title}`.slice(0, 120), asin: ad.asin, brandEntityId: brand.id }, `rocco:${ws.id}:sbasset:${ad.id}`);
      return s;
    });
    if (!r.ok) Object.assign(ad, { stage: "failed", error: r.error });
    else Object.assign(ad, { stage: "checking", assetActionId: (r as { actionId?: string }).actionId });
    if (r.ok) ad.done.push("Amazon is checking the video");
    ad.updatedAt = new Date().toISOString();
    await save();
    return NextResponse.json({ ok: r.ok, ad, error: ad.error });
  }

  if (b.op === "collection") {
    const p = products.find((x) => x.sku === b.sku);
    if (!p?.asin) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    const asins = [...new Set([p.asin, ...(Array.isArray(b.asins) ? b.asins.map(String) : [])].filter((a) => /^[A-Z0-9]{10}$/.test(a) && products.some((x) => x.asin === a)))].slice(0, 10);
    if (asins.length < 3) return NextResponse.json({ ok: false, error: "A product image ad shows 3 to 10 of your products. Pick at least 2 more." }, { status: 400 });
    const headline = String(b.headline ?? "").trim();
    const hp = headlineProblem(headline);
    if (hp) return NextResponse.json({ ok: false, error: hp }, { status: 400 });
    if (!(await spend(store, ws, "campaigns", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.campaigns }, { status: 429 });
    const brand = await brandOrStop();
    if (!brand) return NextResponse.json({ ok: false, error: "Amazon shows no registered brand on this ads account (Brand Registry needed)." });
    const keywords = pickKeywords([]);
    const rec = newSbAd({ account: account.id, sku: p.sku, asin: p.asin, title: p.title ?? p.sku, by, format: "collection", stage: "building", asins, headline, brand: brand.name, brandEntityId: brand.id, keywords, budget: budgetOf() });
    rec.ceiling = Math.max(SB.floor, sbCeiling({ price: p.units > 0 ? p.sales / p.units : undefined, breakevenAcos: p.breakevenAcos }).ceiling);
    list.push(rec); await save();
    trackServer(ws.id, "job_approved", { kind: "sb_collection", mode: "create", changes: keywords.length });
    const r = await asPerson(store, ws, () => buildSbCampaign({ id: account.id, country: account.country }, rec, `rocco:${ws.id}:sb:${rec.id}`));
    Object.assign(rec, { campaignId: r.campaignId, adGroupId: r.adGroupId, done: r.done, stage: r.ok ? "live" : "failed", ...(r.ok ? { checkAt: new Date(Date.now() + 14 * 86_400_000).toISOString() } : { error: r.error }), updatedAt: new Date().toISOString() });
    await save();
    return NextResponse.json({ ok: r.ok, ad: rec, error: rec.error });
  }

  if (b.op === "pause") {
    if (!ad?.campaignId) return NextResponse.json({ ok: false, error: "Nothing to pause." }, { status: 400 });
    const r = await asPerson(store, ws, () => pauseSb(account.id, ad.campaignId!, `rocco:${ws.id}:sbpause:${ad.id}`));
    if (r.ok) { ad.stage = "paused"; ad.updatedAt = new Date().toISOString(); await save(); }
    return NextResponse.json({ ok: r.ok, ad, error: r.ok ? undefined : r.error });
  }

  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
