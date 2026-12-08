import { describe, expect, it } from "vitest";
import { capCheck } from "../amazon/caps";
import { autoGroupOf, autoGroups, bestChild, brandDefense, organicCannibal, sponsoredBrands, sqpBySearch, sqpChoice, type ChildAd, type SqpRow, type TargetAgg } from "./pro";

const S = { targetAcos: 0.3, breakevenAcos: 0.45, days: 30, brands: ["habit nest"] };
const T = (o: Partial<TargetAgg>): TargetAgg => ({ ad: "sp", campaign: "Auto 1", campaignId: "c1", adGroup: "AG", adGroupId: "g1", text: "close-match", targetId: "t1", clicks: 40, spend: 40, sales: 100, orders: 4, impressions: 4000, bid: 1, ...o });
const Q = (o: Partial<SqpRow>): SqpRow => ({ asin: "B01", query: "weight loss journal", volume: 5000, asinImpr: 2000, totalImpr: 20000, asinClicks: 60, totalClicks: 1000, asinPurchases: 6, totalPurchases: 100, ...o });

describe("auto targeting groups", () => {
  it("reads Amazon's group names", () => {
    expect(autoGroupOf("close-match")).toBe("close-match");
    expect(autoGroupOf("LOOSE_MATCH")).toBe("loose-match");
    expect(autoGroupOf("weight loss journal")).toBeNull();
  });
  it("cuts a group above break-even and raises a cheap winner, each on its own bid", () => {
    const r = autoGroups([T({ text: "substitutes", targetId: "t2", spend: 60, sales: 100 }), T({ text: "close-match", spend: 20, sales: 200, orders: 8 })], S);
    expect(r.proposals.map((p) => [p.code, p.target, p.proposed])).toEqual([["A1", "substitutes", 0.8], ["A2", "close-match", 1.15]]);
    expect(r.proposals[0].ids?.keywordId).toBe("t2");
    expect(r.proposals[0].valueMonthly).toBeGreaterThan(0);
    for (const p of r.proposals) expect(capCheck(p)).toBeNull();
  });
  it("cuts loose match / complements above target even under break-even", () => {
    const r = autoGroups([T({ text: "loose-match", spend: 40, sales: 100 }), T({ text: "close-match", spend: 40, sales: 100 })], S);
    expect(r.proposals.map((p) => p.target)).toEqual(["loose-match"]);
  });
  it("waits for 20 clicks and gives a finding when the bid isn't known", () => {
    expect(autoGroups([T({ clicks: 10, spend: 60 })], S).proposals).toHaveLength(0);
    const r = autoGroups([T({ spend: 60, bid: undefined })], S);
    expect(r.proposals).toHaveLength(0);
    expect(r.findings[0].title).toMatch(/Close match overspends/);
  });
});

describe("organic cannibalization", () => {
  const kw = T({ text: "weight loss journal", matchType: "EXACT", clicks: 30, spend: 45, sales: 120, orders: 4, bid: 1.2 });
  it("lowers the bid where you already win the search organically", () => {
    const r = organicCannibal([Q({ asinClicks: 400 })], [kw], new Map([["weight loss journal", 30]]), S);
    expect(r.proposals).toHaveLength(1);
    expect(r.proposals[0]).toMatchObject({ code: "O1", kind: "bid", current: 1.2, proposed: 0.96 });
    expect(r.proposals[0].reason).toMatch(/37% of this search's clicks without ads/);
  });
  it("leaves brand searches, small searches and cheap keywords alone", () => {
    expect(organicCannibal([Q({ query: "habit nest journal", asinClicks: 400 })], [{ ...kw, text: "habit nest journal" }], new Map(), S).proposals).toHaveLength(0);
    expect(organicCannibal([Q({ asinClicks: 100 })], [kw], new Map([["weight loss journal", 30]]), S).proposals).toHaveLength(0);
    expect(organicCannibal([Q({ asinClicks: 400 })], [{ ...kw, sales: 1000 }], new Map(), S).proposals).toHaveLength(0);
  });
});

describe("SQP keyword choice", () => {
  it("adds up your ASINs per search without double-counting the search totals", () => {
    const m = sqpBySearch([Q({}), Q({ asin: "B02", asinClicks: 40, asinPurchases: 4 })]);
    const q = m.get("weight loss journal")!;
    expect(q.asinClicks).toBe(100);
    expect(q.totalClicks).toBe(1000);
  });
  it("pushes a search where you convert above the market", () => {
    const kw = T({ text: "weight loss journal", matchType: "EXACT", spend: 20, sales: 100 });
    const r = sqpChoice([Q({ asinClicks: 100, asinPurchases: 20 })], [kw], S);
    expect(r.proposals[0]).toMatchObject({ code: "Q1", proposed: 1.15 });
  });
  it("says to add the keyword when it isn't targeted, and to fix the listing when it converts below market", () => {
    const up = sqpChoice([Q({ asinClicks: 100, asinPurchases: 20 })], [], S);
    expect(up.findings[0].title).toMatch(/Push/);
    const fix = sqpChoice([Q({ asinClicks: 100, asinPurchases: 2, asinPrice: 24.99, marketPrice: 17.5 })], [], S);
    expect(fix.findings[0].title).toMatch(/Fix the listing/);
    expect(fix.findings[0].detail).toMatch(/\$24.99 vs \$17.50/);
  });
});

describe("brand defense", () => {
  const P = [{ asin: "B01", sku: "S1", orders: 20, sales: 500 }, { asin: "B02", sku: "S2", orders: 5, sales: 100 }, { asin: "B03", sku: "S3", orders: 1, sales: 10 }];
  it("proposes a target for each selling ASIN nobody defends", () => {
    const r = brandDefense(P, new Set(["B01"]), { hasAds: true });
    expect(r.proposals.map((p) => [p.code, p.kind, p.target])).toEqual([["E1", "defense", "B02"]]);
  });
  it("needs two selling products and ads", () => {
    expect(brandDefense(P.slice(0, 1), new Set(), { hasAds: true }).proposals).toHaveLength(0);
    expect(brandDefense(P, new Set(), { hasAds: false }).proposals).toHaveLength(0);
    expect(brandDefense(P, new Set(["B01", "B02"]), { hasAds: true }).findings[0].severity).toBe("win");
  });
});

describe("Sponsored Brands", () => {
  it("bids SB keywords with the SB ad product and sums SB and SD spend", () => {
    const r = sponsoredBrands([T({ ad: "sb", text: "journal", spend: 80, sales: 100 }), T({ ad: "sd", text: "views", spend: 30, sales: 200 })], S);
    expect(r.proposals[0]).toMatchObject({ code: "V1", ad: "sb", proposed: 0.8 });
    expect(r.findings.map((f) => f.title)).toEqual(["Sponsored Brands: $80 spend at 80% ACoS", "Sponsored Display: $30 spend at 15% ACoS"]);
  });
});

describe("best child ASIN", () => {
  const A = (o: Partial<ChildAd>): ChildAd => ({ asin: "C1", sku: "K1", parent: "P1", campaign: "Journal", campaignId: "c1", adGroupId: "g1", adId: "a1", clicks: 100, orders: 3, spend: 80, sales: 75, ...o });
  it("swaps the ad to the sibling that converts best", () => {
    const r = bestChild([A({}), A({ asin: "C2", sku: "K2", adGroupId: "g2", adId: "a2", clicks: 60, orders: 9, spend: 40, sales: 225 })], S);
    expect(r.proposals).toHaveLength(1);
    expect(r.proposals[0]).toMatchObject({ code: "Y1", kind: "child", target: "C1", swap: { to: "C2", sku: "K2" }, ids: { adGroupId: "g1", adIds: ["a1"] } });
  });
  it("only pauses the weak ad when the best sibling already runs in that ad group", () => {
    const r = bestChild([A({}), A({ asin: "C2", sku: "K2", adId: "a2", clicks: 60, orders: 9, spend: 40, sales: 225 })], S);
    expect(r.proposals[0].swap).toEqual({ to: "C2", sku: "K2", had: "a2" });
    expect(r.proposals[0].undo).toBe("Turn the C1 ad back on.");
  });
  it("leaves close siblings and thin data alone", () => {
    expect(bestChild([A({}), A({ asin: "C2", adGroupId: "g2", clicks: 100, orders: 4 })], S).proposals).toHaveLength(0); // 3% vs 4%: close enough
    expect(bestChild([A({ clicks: 20 }), A({ asin: "C2", adGroupId: "g2", clicks: 60, orders: 9 })], S).proposals).toHaveLength(0);
  });
});
