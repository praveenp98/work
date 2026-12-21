import { describe, expect, it } from "vitest";
import { cleanMonth, monthInput } from "./listing-copy";
import { planListing, type SqpWeek } from "./rules/listing-calendar";

describe("cleanMonth", () => {
  it("keeps a compliant bullet and drops brand words and ASINs from the extra terms", () => {
    const c = cleanMonth({ bullet: "A GIFT FOR COOKS:  Three boards in a gift-ready box!", searchTerms: "Woodly, present b0abcdefgh housewarming" }, "Woodly");
    expect(c.bullet).toBe("A GIFT FOR COOKS: Three boards in a gift-ready box");
    expect(c.searchTerms).toBe("present housewarming");
  });
  it("drops a bullet with a health claim", () => {
    expect(cleanMonth({ bullet: "RELIEF: Clinically proven to relieve joint pain for everyone who uses it daily.", searchTerms: "" }).bullet).toBeUndefined();
  });
});

describe("monthInput", () => {
  it("gives the writer the searches, the missing words and the season", () => {
    const l = { sku: "S", asin: "B0X0000001", title: "Bamboo Cutting Board", bullets: ["EASY CARE: wipe clean."], keywords: "" };
    const wk = (search: string, week: string, volume: number): SqpWeek => ({ search, asin: "B0X0000001", week, volume, ai: 1, ac: 1, ap: 0, ti: 10, tc: 10, tp: 1 });
    const plan = planListing({ listing: l, sqp: [wk("cutting board gift", "2026-11-30", 900), wk("cutting board gift", "2026-10-26", 300)], market: "US", now: new Date("2026-12-02T00:00:00Z") })!;
    const t = monthInput(l, plan, "English");
    expect(t).toMatch(/cutting board gift \(900 searches this month, rising\)/);
    expect(t).toMatch(/Christmas in 23 days/);
    expect(t).toMatch(/never says: gift/);
  });
});
