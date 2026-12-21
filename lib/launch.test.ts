import { describe, expect, it } from "vitest";
import { campaignNames, launchTargets, parseSuggestions, planLaunch } from "./launch";
import { targetBody } from "./create-campaign";
import { planFor } from "./apply";
import { buildJobs, winnersTitle } from "./jobs";
import type { Proposal } from "./rules/types";

// Shape from a live AMAZON_ADS_SP_TARGET_RECOMMENDATIONS_FIND read (Dec 6); bids are cents.
const rec = (keyword: string, ex: number, br: number) => ({ keyword, bidInfo: [{ matchType: "EXACT", suggestedBid: { rangeMedian: ex } }, { matchType: "BROAD", suggestedBid: { rangeMedian: br } }] });
const result = { success: [{ index: 0, response: { keywordTargetList: [rec("Fitness Journal", 55, 66), rec("fitness journal", 50, 60), rec("workout journal", 46, 85), rec("lifting notebook", 900, 10), rec("gym log", 5, 5)] } }] };

describe("launch ads for a product with no ads", () => {
  it("reads Amazon's suggestions: dollars, deduped, bids capped", () => {
    const k = parseSuggestions(result);
    expect(k.map((x) => x.keyword)).toEqual(["fitness journal", "workout journal", "lifting notebook", "gym log"]);
    expect(k[0]).toMatchObject({ exact: 0.55, broad: 0.66, rank: 1 });
    expect(k[2].exact).toBe(3); // capped
    expect(k[3].exact).toBe(0.2); // floor
    expect(parseSuggestions(null)).toEqual([]);
  });
  it("plans budget, auto bid and keywords", () => {
    const plan = planLaunch({ sku: "S1", asin: "B1", title: "Weightlifting Journal: Gym Log" }, parseSuggestions(result), 500);
    expect(plan.budget).toBe(200);
    expect(plan.autoBid).toBe(0.55); // median of the top exact bids
    expect(plan.broadTop).toBe(4);
    expect(planLaunch({ sku: "S1", asin: "B1", title: "" }, []).autoBid).toBe(0.75);
    expect(campaignNames({ name: "Weightlifting Journal: Gym Log", sku: "S1" }, "2026-12-06").auto).toBe("Rocco - Launch - Weightlifting Journal - Auto - 2026-12-06");
  });
  it("keyword campaign: all as exact, the top few also broad", () => {
    const plan = planLaunch({ sku: "S1", asin: "B1", title: "x" }, parseSuggestions(result));
    const t = launchTargets(plan, { campaignId: "c", adGroupId: "g" }) as { targetDetails: { keywordTarget: { matchType: string } }; bid: number }[];
    expect(t.filter((x) => x.targetDetails.keywordTarget.matchType === "EXACT")).toHaveLength(4);
    expect(t.filter((x) => x.targetDetails.keywordTarget.matchType === "BROAD")).toHaveLength(4);
  });
});

describe("product targets (ASIN winners)", () => {
  it("builds product and negative product targets in DataDoe's checked format", () => {
    expect(targetBody({ asin: "b0abc12345" }, { campaignId: "c", adGroupId: "g" }, { bid: 0.811 })).toEqual({ campaignId: "c", adGroupId: "g", adProduct: "SPONSORED_PRODUCTS", negative: false, state: "ENABLED", bid: 0.81, targetType: "PRODUCT", targetDetails: { productTarget: { matchType: "PRODUCT_EXACT", productIdType: "ASIN", product: { productId: "B0ABC12345" } } } });
    expect(targetBody({ asin: "B0ABC12345" }, { campaignId: "c", adGroupId: "g" }, { negative: true, bid: 1 })).not.toHaveProperty("bid");
  });
  it("negative product proposals are now one tap", () => {
    const p: Proposal = { code: "N1", kind: "negative", campaign: "C", adGroup: "G", target: "b0abc12345", matchType: "negative product", reason: "", valueMonthly: 1, undo: "", ids: { campaignId: "c", adGroupId: "g" } };
    const plan = planFor(p)!;
    expect(plan.type).toBe("AMAZON_ADS_TARGETS_ADD");
    expect((plan.details.targets[0] as { targetType: string }).targetType).toBe("PRODUCT");
  });
  it("names the job for searches + competitor products", () => {
    const h = (code: string, target: string, matchType: string): Proposal => ({ code, kind: "harvest", campaign: "", adGroup: "", target, matchType, proposed: 0.9, reason: "", valueMonthly: 0, undo: "" });
    const ps = [h("H1", "gym log", "exact"), h("H2", "b0abc12345", "product")];
    expect(winnersTitle(ps)).toBe("New campaigns: 1 proven search + 1 competitor product");
    expect(winnersTitle([ps[1]])).toBe("New product-targeting campaign: 1 competitor product that sells");
    const job = buildJobs(ps).find((j) => j.kind === "new_campaign")!;
    expect(job.items.find((i) => i.code === "H2")!.label).toBe("“B0ABC12345”");
    expect(job.items.find((i) => i.code === "H2")!.detail).toContain("product target");
  });
});

describe("planLaunch bid ceiling from the price (Dec 21)", () => {
  it("never goes above the ceiling, whatever Amazon suggests", () => {
    const sug = [{ keyword: "a", rank: 1, exact: 2.4, broad: 2.1 }, { keyword: "b", rank: 2, exact: 0.6, broad: 0.5 }];
    const p = planLaunch({ sku: "S", asin: "B0TEST0001", title: "T" }, sug, 20, { exact: 0.93, broad: 0.65, auto: 0.74 });
    expect(p.keywords[0].exact).toBe(0.93);
    expect(p.keywords[0].broad).toBe(0.65);
    expect(p.keywords[1].exact).toBe(0.6);
    expect(p.autoBid).toBeLessThanOrEqual(0.74);
  });
});
