import { describe, expect, it } from "vitest";
import { itemOutcomes, friendlyItemError } from "./apply";
import { adName, amazonError } from "./datadoe";
import { findNegatives, headTerms, isAsin, mergeByAdGroup } from "./rules/negatives";
import { liveRows, matchNegative, renameCols } from "./negative-lookup";
import type { TermStats } from "./rules/aggregate";

// Regressions from Praveen's first live approvals on Dec 8 (11 negatives: 9 live, 2 duplicates; campaign name rejected).

const T = (o: Partial<TermStats>): TermStats => ({ campaign: "C", adGroup: "G", targeting: "journal", matchType: "BROAD", searchTerm: "x", impressions: 0, clicks: 0, spend: 0, sales: 0, orders: 0, ...o });
const S = { targetAcos: 0.3, minClicksNegative: 10 } as Parameters<typeof findNegatives>[1];

describe("bulk-sheet outcomes", () => {
  it("reads DataDoe's 'Item N:' message as rows 9 and 10 failing (1-based), the rest live", () => {
    const fin = { status: "COMPLETED_WITH_ISSUES", result: { message: "Item 9: [DUPLICATE_FIELD_VALUE_FOUND] Duplicate entry found Item 10: [DUPLICATE_FIELD_VALUE_FOUND] Duplicate entry found", successCount: 9, errorCount: 2 } };
    const r = itemOutcomes(fin, 11);
    expect(r.filter((x) => x.ok)).toHaveLength(9);
    expect(r[8].ok).toBe(false);
    expect(r[9].error).toMatch(/Already in Amazon/);
  });
  it("reads success/error arrays by index and keeps the new target IDs", () => {
    const r = itemOutcomes({ status: "COMPLETED_WITH_ISSUES", result: { success: [{ index: 0, targetId: "t1" }], error: [{ index: 1, message: "[NOT_FOUND] gone" }] } }, 2);
    expect(r[0]).toEqual({ ok: true, id: "t1" });
    expect(r[1].ok).toBe(false);
  });
  it("a whole failed action fails every row with Amazon's words", () => {
    const r = itemOutcomes({ status: "ERROR", result: { message: "something broke" } }, 2);
    expect(r.every((x) => !x.ok && /something broke/.test(x.error!))).toBe(true);
  });
  it("no answer means not confirmed, never 'done'", () => expect(itemOutcomes(null, 1)[0].ok).toBe(false));
  it("plain words for Amazon's codes", () => expect(friendlyItemError("[FIELD_VALUE_CONTAINS_INVALID_CHARACTERS] x")).toMatch(/character/));
});

describe("campaign names Amazon accepts", () => {
  it("swaps the middle dot Amazon rejected and drops symbols", () => {
    expect(adName("Rocco · Exact winners · 2026-12-08")).toBe("Rocco - Exact winners - 2026-12-08");
    expect(adName("Serum™ — Launch")).toBe("Serum - Launch");
  });
  it("shows Amazon's message instead of ERROR \"\"", () => {
    expect(amazonError({ status: "ERROR", error: "", result: { message: "Item 1: [FIELD_VALUE_CONTAINS_INVALID_CHARACTERS] For Country : US, Error : name contains invalid characters" } })).toContain("name contains invalid characters");
  });
});

describe("safer blocking", () => {
  it("one search through three keywords is one row, not three blocks", () => {
    const m = mergeByAdGroup([T({ searchTerm: "fitness journal", targeting: "a", clicks: 10, spend: 5 }), T({ searchTerm: "fitness journal", targeting: "b", clicks: 12, spend: 6 }), T({ searchTerm: "fitness journal", targeting: "c", clicks: 12, spend: 6 })]);
    expect(m).toHaveLength(1);
    expect(m[0].clicks).toBe(34);
  });
  it("never blocks a short category search that shares a word with searches that sell", () => {
    const terms = [T({ searchTerm: "workout journal for men", clicks: 100, orders: 10, sales: 300, spend: 50 }), T({ searchTerm: "fitness journal", clicks: 60, spend: 40 }), T({ searchTerm: "garden hose", clicks: 60, spend: 40 })];
    expect(headTerms(terms)("fitness journal")).toBe(true);
    const out = findNegatives(terms, S);
    expect(out.map((n) => n.keyword)).toEqual(["garden hose"]);
  });
  it("a search the account bids on as a keyword is never blocked", () => {
    const terms = [T({ searchTerm: "budget planner", targeting: "budget planner", matchType: "PHRASE", clicks: 80, spend: 40 }), T({ searchTerm: "dog bowl", clicks: 200, orders: 10, sales: 200, spend: 30 })];
    expect(findNegatives(terms, S).map((n) => n.keyword)).not.toContain("budget planner");
  });
  it("'spent more than one sale is worth' alone doesn't block (45–68% calls went live on Dec 8)", () => {
    const terms = [T({ searchTerm: "dog bowl", clicks: 200, orders: 20, sales: 400, spend: 60 }), T({ searchTerm: "home organizer", clicks: 11, spend: 30 })];
    expect(findNegatives(terms, S).map((n) => n.keyword)).not.toContain("home organizer");
  });
  it("book ASINs are products, not keywords", () => {
    expect(isAsin("0692726713")).toBe(true);
    expect(isAsin("B0BTK6CCFF")).toBe(true);
    expect(isAsin("fitness journal")).toBe(false);
  });
});

describe("undo finds a negative's ID", () => {
  const rows = [
    { id: "1", gid: "g", neg: "true", st: "ENABLED", mt: "EXACT", kw: "fitness journal", asin: "" },
    { id: "2", gid: "g", neg: "false", st: "ENABLED", mt: "BROAD", kw: "fitness journal", asin: "" },
    { id: "3", gid: "g", neg: "true", st: "ENABLED", mt: "PRODUCT_EXACT", kw: "", asin: "0692726713" },
  ];
  it("matches ad group, negative, enabled, keyword and exact", () => expect(matchNegative(rows, "g", "Fitness Journal", false)).toBe("1"));
  it("matches a negative product by ASIN", () => expect(matchNegative(rows, "g", "0692726713", true)).toBe("3"));
  it("never picks the positive keyword", () => expect(matchNegative(rows.slice(1, 2), "g", "fitness journal", false)).toBeUndefined());
  it("reads Amazon's live target list", () => {
    const live = [{ targetId: "246765584796013", adGroupId: "g", negative: true, state: "ENABLED", targetDetails: { keywordTarget: { keyword: "fitness journal", matchType: "EXACT" } } }, { targetId: "5", adGroupId: "g", negative: true, state: "ARCHIVED", targetDetails: { keywordTarget: { keyword: "workout journal", matchType: "EXACT" } } }];
    expect(matchNegative(liveRows(live), "g", "fitness journal", false)).toBe("246765584796013");
    expect(matchNegative(liveRows(live), "g", "workout journal", false)).toBeUndefined();
  });
  it("reads DataDoe's raw export column names", () => {
    const raw = [{ ad_target_id: "9", ad_group_id: "g", ad_target_negative: "true", ad_target_state: "ENABLED", ad_target_match_type: "NEGATIVE_EXACT", ad_target_keyword: "budget planner", ad_target_asin: "" }];
    expect(matchNegative(renameCols(raw), "g", "budget planner", false)).toBe("9");
  });
});
