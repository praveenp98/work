import { describe, expect, it } from "vitest";
import { analyze } from "../analyze";
import { loadFixture } from "../test-utils";
import { brandSplit, splitFromStats, splitStats } from "./brand-split";

const R = (searchTerm: string, spend: number, sales: number, orders: number, clicks = 10) => ({ searchTerm, spend, sales, orders, clicks });

describe("branded vs non-branded score", () => {
  const rows = [
    R("habit nest journal", 20, 200, 10), // branded, 10% ACoS
    R("HabitNest planner", 10, 50, 2), // branded (joined spelling)
    R("habit tracker journal", 60, 150, 5), // non-branded, 40%
    R("weight loss journal", 40, 100, 4), // non-branded, 40%
    R("bird nest", 5, 0, 0), // not the brand
  ];
  it("splits spend, sales and ACoS by the account's brand phrases", () => {
    const s = brandSplit(rows, ["Habit Nest US"]);
    expect(s.phrases).toEqual(["habit nest", "habitnest"]);
    expect(s.branded).toMatchObject({ spend: 30, sales: 250, orders: 12, terms: 2 });
    expect(s.nonBranded).toMatchObject({ spend: 105, sales: 250, orders: 9, terms: 3 });
    expect(s.brandedAcos).toBeCloseTo(0.12);
    expect(s.nonBrandedAcos).toBeCloseTo(0.42);
    expect(s.nonBrandedShare).toBeCloseTo(0.5);
  });
  it("with no brand name everything is non-branded (no invented split)", () => {
    const s = brandSplit(rows, []);
    expect(s.branded.spend).toBe(0);
    expect(s.nonBrandedShare).toBe(1);
  });
  it("no ad sales: no share or ACoS", () => {
    const s = brandSplit([R("habit nest", 5, 0, 0)], ["Habit Nest"]);
    expect(s.nonBrandedShare).toBeNull();
    expect(s.brandedAcos).toBeNull();
  });
  it("round-trips through snapshot stats", () => {
    const s = brandSplit(rows, ["Habit Nest US"]);
    const back = splitFromStats(splitStats(s))!;
    expect(back.phrases).toEqual(s.phrases);
    expect(back.nonBrandedShare).toBeCloseTo(0.5);
    expect(splitFromStats({ spend: 1 })).toBeNull(); // snapshots from before this feature
  });
  it("is saved on every search term analysis", () => {
    const out = analyze(loadFixture("sp-search-term-report.csv"), { brandTerms: ["Bamboo"] });
    const back = splitFromStats(out.analysis.stats)!;
    expect(back.phrases).toEqual(["bamboo"]);
    expect(back.branded.spend + back.nonBranded.spend).toBeCloseTo(Number(out.analysis.stats.spend), 0);
  });
});
