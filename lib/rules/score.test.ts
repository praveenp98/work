import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { loadFixture } from "../test-utils";
import { accountScore } from "./score";

describe("accountScore", () => {
  it("combines every report into one score and money at stake", () => {
    const all = ["sp-search-term-report.csv", "sp-campaign-report.csv", "sp-placement-report.csv", "business-report.csv", "restock-inventory.csv", "sp-bulk-structure.csv"].map((f) => analyze(loadFixture(f)).analysis);
    const s = accountScore(all);
    expect(s.score).toBeLessThan(60);
    expect(s.atStakeMonthly).toBeGreaterThan(1000);
    expect(s.proposals[0].valueMonthly).toBeGreaterThanOrEqual(s.proposals[1].valueMonthly);
  });
  it("is 100 when there is nothing to fix", () => {
    expect(accountScore([{ reportType: "x", headline: "", findings: [], proposals: [], stats: {} }]).score).toBe(100);
  });
});

describe("placement analyzer", () => {
  it("raises profitable placements and zeroes losing ones", () => {
    const a = analyze(loadFixture("sp-placement-report.csv"), { targetAcos: 0.3, breakevenAcos: 0.45 });
    expect(a.kind).toBe("sp_placement");
    const p = a.analysis.proposals;
    // An uploaded report has no current %: the change is in points (capped at 20), made by hand. One change per
    // campaign per day, a cut first: Exact's product pages (50% ACoS, over break-even) go before its top-of-search raise.
    expect(p.map((x) => `${x.campaign}|${x.target}|${x.changePct}`)).toEqual(["SP - Bamboo Board - Exact|Product pages|-20", "SP - Bamboo Board - Broad|Product pages|-20"]);
    const prod = p.find((x) => x.campaign === "SP - Bamboo Board - Broad" && x.target === "Product pages")!;
    expect(prod.proposed).toBeUndefined();
    expect(prod.reason).toMatch(/not below 0%/);
    expect(p[0].reason).toMatch(/vs 40% on rest of search/); // the baseline, when the campaign has one
    // The top-of-search raise is still said, as a finding (+10: 18.3% ACoS is under 80% of the 30% target, not under 60%).
    expect(a.analysis.findings.some((f) => /Exact: Top of search is your sweet spot/.test(f.title))).toBe(true);
    expect(p.some((x) => x.target === "Other")).toBe(false);
  });
});
