import { describe, expect, it } from "vitest";
import { baRelevant, baRows, medianCpc, productFor, rankBudget, rankSearches, untestedKeywords, RANK, type RankProduct } from "./rank";
import { filterBa } from "../rank-data";
import { kindOf, ACTION, CAT_OF, explainJob } from "../jobs";
import { reversePlan } from "../undo";
import { isRaise } from "../strategy";

const products: RankProduct[] = [
  { asin: "B0HABIT01", sku: "HN-1", title: "Habit Tracker Journal: Daily Planner for Goals and Habits", sales: 900 },
  { asin: "B0FOOD001", sku: "FJ-1", title: "Food Journal for Weight Loss, Meal Planner and Diet Tracker", sales: 400 },
];
const row = (term: string, rank: number, asin: string, click: number, conv: number, date = "2026-12-06") => ({ date, search_term: term, search_frequency_rank: rank, clicked_asin: asin, clicked_item_name: "x", click_share_rank: 1, click_share: click, conversion_share: conv });

describe("productFor", () => {
  it("matches only when every meaningful word of the search is in the title", () => {
    expect(productFor("habit tracker journal", products)?.sku).toBe("HN-1");
    expect(productFor("habit trackers", products)?.sku).toBe("HN-1"); // plural folded
    expect(productFor("food journal weight loss", products)?.sku).toBe("FJ-1");
    expect(productFor("journal", products)).toBeNull(); // one word: too broad
    expect(productFor("moleskine habit journal", products)).toBeNull(); // another brand's name
  });
  it("ties go to the product that sells more", () => {
    expect(productFor("journal planner", products)?.sku).toBe("HN-1");
  });
});

describe("rankSearches (R codes)", () => {
  const rows = baRows([
    row("habit tracker journal", 1200, "B0RIVAL01", 0.3, 0.35),
    row("habit tracker journal", 1200, "B0RIVAL02", 0.2, 0.2),
    row("habit tracker", 800, "B0HABIT01", 0.4, 0.5), // you're #1: skipped
    row("habit tracker", 800, "B0RIVAL01", 0.2, 0.1),
    row("food journal", 5000, "B0RIVAL03", 0.3, 0.3),
    row("daily planner", 300, "B0RIVAL04", 0.3, 0.3), // you already bid on it
    row("habit nest journal", 900, "B0RIVAL05", 0.3, 0.3), // your brand: brand defense's job
    row("food journal", 4000, "B0RIVAL03", 0.3, 0.3, "2026-11-29"), // older week ignored
    row("planner goals", 400_000, "B0RIVAL06", 0.3, 0.3), // too rare
  ]);
  const out = rankSearches(rows, products, { brands: ["Habit Nest"], targeted: new Set(["daily planner"]), cpc: 1 });

  it("picks popular searches that fit, most searched first, skipping wins, targeted, brand and rare searches", () => {
    expect(out.proposals.map((p) => p.target)).toEqual(["habit tracker journal", "food journal"]);
    expect(out.proposals.map((p) => p.code)).toEqual(["R1", "R2"]);
  });
  it("carries the product, an exact match and a capped bid", () => {
    const p = out.proposals[0];
    expect(p).toMatchObject({ kind: "rank", matchType: "exact", skus: ["HN-1"], asin: "B0HABIT01", proposed: 1.1, source: "brand_analytics" });
    expect(p.reason).toContain("B0RIVAL01");
    expect(p.reason).toContain("55% of its sales");
    expect(out.findings).toHaveLength(1);
  });
  it("says where you stand when you're in the top 3 but not first", () => {
    const r = rankSearches(baRows([row("habit tracker journal", 100, "B0RIVAL01", 0.5, 0.5), row("habit tracker journal", 100, "B0HABIT01", 0.2, 0.1)]), products, { targeted: new Set() });
    expect(r.proposals[0].reason).toContain("You're #2 in clicks");
    expect(r.proposals[0].proposed).toBe(0.83); // no CPC data: $0.75 × 1.1
  });
  it("caps searches per product", () => {
    const many = baRows(Array.from({ length: 9 }, (_, i) => row(`habit tracker journal ${["daily", "planner", "goals", "habits", "goal", "habit", "tracker", "journal", "daily planner"][i]}`, 100 + i, "B0RIVAL01", 0.3, 0.3)));
    const r = rankSearches(many, products, { targeted: new Set() });
    expect(r.proposals.length).toBeLessThanOrEqual(RANK.perProduct);
  });
});

describe("untestedKeywords (K codes)", () => {
  const sug = new Map([["B0HABIT01", [{ keyword: "habit tracker", exact: 0.9 }, { keyword: "goal planner", exact: 5 }, { keyword: "habit nest planner", exact: 1 }, { keyword: "habit journal", exact: 0.6 }]]]);
  it("drops keywords you bid on, brand searches and the R job's picks; caps the bid", () => {
    const out = untestedKeywords(sug, products, { brands: ["Habit Nest"], targeted: new Set(["habit tracker"]), taken: new Set(["habit journal"]) });
    expect(out.map((p) => [p.code, p.target, p.proposed])).toEqual([["K1", "goal planner", RANK.maxBid]]);
    expect(out[0]).toMatchObject({ kind: "rank", skus: ["HN-1"], source: "amazon_suggested" });
  });
});

describe("helpers", () => {
  it("median CPC needs 3 exact keywords with clicks", () => {
    const t = (clicks: number, spend: number) => ({ ad: "sp", matchType: "EXACT", clicks, spend });
    expect(medianCpc([t(10, 5), t(10, 10)])).toBeUndefined();
    expect(medianCpc([t(10, 5), t(10, 10), t(10, 20)])).toBe(1);
  });
  it("budget is $5 a search, $10–50", () => {
    expect(rankBudget(1)).toBe(10);
    expect(rankBudget(4)).toBe(20);
    expect(rankBudget(20)).toBe(50);
  });
  it("filterBa keeps only this account's rows whose search could fit a product", () => {
    const csv = ["seller_or_vendor_id,date,search_term,search_frequency_rank,clicked_asin,click_share,conversion_share", "A1,2026-12-06,habit tracker journal,10,B0X,0.3,0.3", "A1,2026-12-06,dog food,5,B0Y,0.3,0.3", "A2,2026-12-06,habit tracker,10,B0Z,0.3,0.3"].join("\n");
    expect(filterBa(csv, "A1", products).map((r) => r.search_term)).toEqual(["habit tracker journal"]);
    expect(baRelevant(products)("journal")).toBe(false);
  });
});

describe("rank jobs wiring", () => {
  const p = rankSearches(baRows([row("habit tracker journal", 100, "B0RIVAL01", 0.5, 0.5)]), products, { targeted: new Set() }).proposals[0];
  it("is a new-campaign job, counts as a raise, and undo pauses the campaign", () => {
    expect(kindOf(p)).toBe("rank");
    expect(CAT_OF.rank).toBe("campaigns");
    expect(ACTION.rank).toContain("Undo pauses");
    expect(explainJob("rank", [p], 0).effect).toContain("organic rank");
    expect(isRaise(p)).toBe(true);
    expect(reversePlan({ ...p, ids: { campaignId: "C1" } })?.type).toBe("AMAZON_ADS_CAMPAIGNS_UPDATE");
  });
});
