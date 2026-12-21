import { describe, expect, it } from "vitest";
import { applyVideoPayment, assetOf, extraVideosLeft, nextVideo, SB, type SbAd, videosThisMonth, brandEntityOf, conceptProblem, headlineProblem, sbCampaignBody, sbCeiling, sbCollectionAdBody, sbKeywords, sbTargetsBody, sbVideoAdBody, videoConcepts, videoCostUsd } from "./sb-ads";
import { parseVideoStatus, videoBody } from "./higgsfield";

describe("Brand ads (Sponsored Brands video + product collection)", () => {
  it("bid ceiling: $38 with no history stays under $1", () => {
    expect(sbCeiling({ price: 38 }).ceiling).toBe(0.68);
    expect(sbCeiling({ price: 38, breakevenAcos: 0.25 }).ceiling).toBe(0.46);
    expect(sbCeiling({ price: 38, clicks: 100, orders: 12 }).ceiling).toBe(1.37);
    expect(sbCeiling({ price: 5 }).ceiling).toBe(0.25);
  });
  it("keywords: sellers first, capped bids, no ASINs or competitor names", () => {
    const k = sbKeywords({ ceiling: 0.68, avoid: ["moleskine"], terms: [{ t: "Workout Journal", s: 20, sa: 80, o: 4, c: 40 }, { t: "b0abcdefgh", s: 5, sa: 10, o: 1, c: 5 }, { t: "gym log", s: 9, sa: 0, o: 0, c: 9 }], suggested: [{ keyword: "fitness planner", rank: 1, exact: 1.9, broad: 1.4 }, { keyword: "moleskine journal", rank: 2, exact: 1, broad: 1 }] });
    expect(k.map((x) => x.keyword)).toEqual(["workout journal", "fitness planner"]);
    expect(k[0]).toMatchObject({ match: "EXACT", bid: 0.55 });
    expect(k[1]).toMatchObject({ match: "BROAD", bid: 0.68 });
  });
  it("request bodies match the formats DataDoe validated (dry runs, Dec 21)", () => {
    const c = sbCampaignBody({ name: "x", budget: 20, brandEntityId: "ENTITY1", country: "US", start: "2026-12-22T00:00:00Z" }).campaigns[0];
    expect(c).toMatchObject({ adProduct: "SPONSORED_BRANDS", kpi: "CLICKS", bidStrategy: "MANUAL", smartDefault: "MANUAL", brandId: "ENTITY1" });
    const v = sbVideoAdBody({ adGroupId: "g", name: "n", asin: "B01", assetId: "a", assetVersion: "v" }).ads[0].creative.componentCreative.productVideoSettings;
    expect(v.videos).toEqual([{ assetId: "a", assetVersion: "v" }]);
    const p = sbCollectionAdBody({ adGroupId: "g", name: "n", brand: "Brand", headline: "Track every workout", asins: ["B1", "B2", "B3"] }).ads[0].creative.componentCreative.productCollectionSettings as Record<string, unknown>;
    expect(p.headlines).toEqual(["Track every workout"]);
    expect(sbTargetsBody({ campaignId: "c", adGroupId: "g", keywords: [{ keyword: "k", match: "EXACT", bid: 0.5, why: "" }] }).targets[0]).toMatchObject({ adProduct: "SPONSORED_BRANDS", bid: 0.5 });
  });
  it("rules: headlines ≤ 32 with no claims; ideas without banned words", () => {
    expect(headlineProblem("Track every workout")).toBeNull();
    expect(headlineProblem("The #1 best seller workout journal")).toMatch(/32|claims/);
    expect(conceptProblem({ frame: "A journal on a desk with a 5 star rating badge shown", motion: "Slow push in on the journal on the desk" })).toMatch(/doesn't allow/);
    const ideas = videoConcepts({ title: "Workout Journal, 13 weeks", bullets: ["Track progress: every set"] });
    expect(ideas).toHaveLength(3);
    ideas.forEach((i) => expect(conceptProblem(i)).toBeNull());
  });
  it("parses Amazon + Higgsfield results; cost ≈ $3.23 a video", () => {
    expect(brandEntityOf({ brands: [{ brandId: "A1", brandEntityId: "ENTITYX1", brandRegistryName: "Nest" }] })).toEqual({ id: "ENTITYX1", name: "Nest" });
    expect(assetOf({ items: [{ assetId: "amzn1.a", assetVersion: "version_v1", issues: [{ message: "too short" }] }] })).toEqual({ assetId: "amzn1.a", assetVersion: "version_v1", issues: ["too short"] });
    expect(parseVideoStatus({ status: "completed", request_id: "r", video: { url: "https://cdn/x.mp4" } })).toMatchObject({ status: "completed", video: "https://cdn/x.mp4" });
    expect(videoBody({ imageUrl: "https://x", prompt: "p", seconds: 60 }).duration).toBe(45);
    expect(videoCostUsd()).toBe(3.23);
  });
});

describe("Extra brand videos ($10 each)", () => {
  const vid = (o: Partial<SbAd>): SbAd => ({ id: Math.random().toString(), at: "2026-12-05T00:00:00Z", account: "a1", sku: "s", asin: "B0", title: "t", by: "me", format: "video", stage: "ready", videoRequestId: "r", keywords: [], budget: 20, ceiling: 1, done: [], ...o });
  const now = new Date("2026-12-21T00:00:00Z");
  it("uses the 2 included first, then paid extras, then asks to buy", () => {
    expect(SB.extraVideoCents).toBe(1000);
    expect(nextVideo([vid({})], "a1", [], now)).toBe("included");
    const two = [vid({}), vid({})];
    expect(nextVideo(two, "a1", [], now)).toBeNull();
    expect(nextVideo(two, "a1", ["pay_1"], now)).toBe("extra");
    expect(extraVideosLeft(["pay_1"], [...two, vid({ extra: true })])).toBe(0);
    expect(nextVideo(two, "a2", [], now)).toBe("included"); // per account
    expect(nextVideo(two, "a1", [], new Date("2027-01-02T00:00:00Z"))).toBe("included"); // new month
  });
  it("a render that failed doesn't use a video", () => {
    expect(videosThisMonth([vid({ stage: "failed" }), vid({ stage: "failed" })], "a1", now)).toBe(0);
    expect(extraVideosLeft(["p"], [vid({ extra: true, stage: "failed" })])).toBe(1);
  });
  it("adds one per payment and takes it back on refund", () => {
    const ws: { brandVideos?: { paid: string[] } } = {};
    applyVideoPayment(ws, "p1", true); applyVideoPayment(ws, "p1", true);
    expect(ws.brandVideos?.paid).toEqual(["p1"]);
    applyVideoPayment(ws, "p1", false);
    expect(ws.brandVideos?.paid).toEqual([]);
  });
});
