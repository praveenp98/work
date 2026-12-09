import { describe, expect, it } from "vitest";
import { bidFor, campaignName, candidatesFromTerms, compare, mergeCandidates, parseAsins, rank, shopperPrice } from "./competitor-targets";
import { targetBody } from "./create-campaign";

const own = new Set(["B0OWN00001"]);
const offer = (landed: number, share?: number) => ({ sellerId: "s", listing: landed, ship: 0, landed, fba: true, ...(share !== undefined ? { share } : {}) });

describe("competitor candidates", () => {
  it("takes competitor ASINs from the product's own terms, never the seller's own", () => {
    const c = candidatesFromTerms([{ t: "b0comp0001", s: 6, sa: 40, o: 2, c: 8 }, { t: "fitness journal", s: 9, sa: 0, o: 0, c: 9 }, { t: "B0OWN00001", s: 1, sa: 0, o: 0, c: 1 }, { t: "0692726713", s: 2, sa: 0, o: 0, c: 4 }], own);
    expect(c.map((x) => x.asin)).toEqual(["B0COMP0001", "0692726713"]);
  });
  it("reads pasted ASINs and Amazon links", () => {
    expect(parseAsins("https://www.amazon.com/Some-Thing/dp/B0ABCDEF12/ref=x, b0zzzzzzz9 B0OWN00001 hello 1234567890 123456789X", own)).toEqual(["B0ABCDEF12", "B0ZZZZZZZ9", "1234567890", "123456789X"]);
    expect(mergeCandidates(candidatesFromTerms([{ t: "B0ABCDEF12", s: 1, sa: 0, o: 0, c: 1 }], own), ["B0ABCDEF12", "B0ZZZZZZZ9"]).map((c) => `${c.asin}:${c.from}`)).toEqual(["B0ABCDEF12:ads", "B0ZZZZZZZ9:you"]);
  });
});

describe("price comparison", () => {
  const c = { asin: "B0COMP0001", from: "ads" as const, clicks: 10, orders: 1, spend: 9, sales: 30 };
  it("shopper price = featured offer with the biggest share, else lowest offer", () => {
    expect(shopperPrice({ asin: "x", featured: [offer(20, 10), offer(22, 80)], offers: [offer(18)] })).toBe(22);
    expect(shopperPrice({ asin: "x", featured: [], offers: [offer(30), offer(25)] })).toBe(25);
    expect(shopperPrice({ asin: "x", featured: [], offers: [] })).toBeNull();
  });
  it("ticks only pages where the product is at least 5% cheaper", () => {
    expect(compare(45, c, 75, "$", null)).toMatchObject({ verdict: "cheaper", beat: true, why: "You're $30.00 cheaper (40%): $45.00 vs their $75.00." });
    expect(compare(74, c, 75, "$", null)).toMatchObject({ verdict: "same", beat: false });
    expect(compare(75, c, 45, "$", null)).toMatchObject({ verdict: "pricier", beat: false });
    expect(compare(75, c, null, "$", null)).toMatchObject({ verdict: "unknown", beat: false });
    expect(compare(null, c, 50, "$", null)).toMatchObject({ verdict: "unknown", beat: false });
  });
  it("bids from what the page's clicks cost, capped", () => {
    expect(bidFor(c, 0.5)).toBe(0.9);
    expect(bidFor({ ...c, clicks: 1 }, 0.5)).toBe(0.5);
    expect(bidFor({ ...c, clicks: 0, spend: 0 }, null)).toBe(0.75);
    expect(bidFor({ ...c, spend: 100 }, null)).toBe(3);
  });
  it("ranks winners first", () => {
    const l = rank([compare(75, c, 45, "$", null), compare(45, { ...c, asin: "B" }, 75, "$", null), compare(74, { ...c, asin: "C" }, 75, "$", null)]);
    expect(l.map((x) => x.verdict)).toEqual(["cheaper", "same", "pricier"]);
  });
});

describe("campaign", () => {
  it("names it and targets the competitor ASIN exactly", () => {
    expect(campaignName({ title: "The Bodyweight Transformation Journal, Hardcover", sku: "S" }, "2026-12-09")).toBe("Rocco - Competitors - The Bodyweight Transformation Journal - 2026-12-09");
    expect(targetBody({ asin: "b0comp0001" }, { campaignId: "c", adGroupId: "g" }, { bid: 0.9 })).toMatchObject({ targetType: "PRODUCT", bid: 0.9, targetDetails: { productTarget: { matchType: "PRODUCT_EXACT", product: { productId: "B0COMP0001" } } } });
  });
});
