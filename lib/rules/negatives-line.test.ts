import { describe, expect, it } from "vitest";
import type { TermStats } from "./aggregate";
import { EXPECTED_ORDERS_LINE, findNegatives, lineText, negativeLine } from "./negatives";
import { DEFAULT_SETTINGS as S } from "./settings";

const T = (searchTerm: string, clicks: number, orders: number, spend: number, sales: number, adGroup = "A"): TermStats =>
  ({ campaign: "C", adGroup, targeting: "x", matchType: "BROAD", searchTerm, impressions: clicks * 40, clicks, spend, sales, orders });

describe("the clicks-per-order line in each negative", () => {
  it("is the rule's real threshold: 2× clicks per order, floored at the minimum clicks", () => {
    expect(EXPECTED_ORDERS_LINE).toBe(2);
    expect(negativeLine(1 / 9, 10, "account")).toEqual({ clicksPerOrder: 9, multiple: 2, clicks: 18, minClicks: 10, scope: "account" });
    expect(negativeLine(1 / 3, 10, "account")!.clicks).toBe(10); // 2 × 3 = 6, but never under 10 clicks
    expect(negativeLine(0, 10, "account")).toBeUndefined();
  });

  it("reads in plain words", () => {
    expect(lineText(negativeLine(1 / 9, 10, "account")!)).toBe("Your account converts 1 order per 9 clicks, so 2× that = 18 clicks with no order is the line.");
    expect(lineText(negativeLine(0.3, 10, "ad group")!)).toBe("This ad group converts 1 order per 3.3 clicks, so 2× that ≈ 6.6, so 7 clicks with no order is the line (I never call one before 10 clicks).");
  });

  it("shows the line with the numbers the rule used on the actual term", () => {
    // Account: 9 orders on 81 clicks besides the dud = 1 order per 9 clicks (the dud's own 38 clicks count too).
    const terms = [T("winner", 81, 13, 60, 400, "B"), T("dud term", 38, 0, 30, 0, "B")];
    const n = findNegatives(terms, S).find((x) => x.keyword === "dud term")!;
    // 13 orders / 119 clicks → 1 per 9.2 clicks → line 19 clicks; 38 ≥ 19.
    expect(n.line).toMatchObject({ clicksPerOrder: 9.2, clicks: 19, scope: "ad group" });
    expect(n.reason).toContain("38 clicks, 0 orders. This ad group converts 1 order per 9.2 clicks, so 2× that ≈ 18.4, so 19 clicks with no order is the line.");
  });

  it("doesn't claim the line when only the money test or junk intent made the call", () => {
    const terms = [T("board", 400, 30, 300, 1200), T("free board", 11, 0, 9, 0)];
    const n = findNegatives(terms, S).find((x) => x.keyword === "free board")!;
    expect(n.why).toBe("junk_intent");
    expect(n.reason).not.toContain("is the line");
  });
});
