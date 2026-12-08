import { describe, expect, it } from "vitest";
import { couponMoment, promoJobs } from "./promos";
import type { Snapshot } from "./store/types";

const biz = { kind: "business_report", stats: { sessions: 4000, conversionPct: 12.5 } } as unknown as Snapshot;
const dec8 = new Date("2026-12-08T10:00:00Z");

describe("coupons & promotions (per account, per marketplace)", () => {
  it("picks the next shopping moment for the marketplace", () => {
    expect(couponMoment("US", dec8)?.name).toBe("Christmas");
    expect(couponMoment("UK", dec8)?.name).toBe("Christmas");
    expect(couponMoment("IN", dec8)).toBeNull(); // no Indian gifting or sale date in the next 35 days
  });
  it("coupon job is dated and starts before the rush; brand promos list Amazon's audiences", () => {
    const [c, b] = promoJobs({ country: "US", biz, now: dec8 });
    expect(c).toMatchObject({ kind: "coupon", mode: "manual", title: "Coupon for Christmas (in 17 days)" });
    expect(c.items[0].label).toBe("Christmas: Dec 20 → Dec 25");
    expect(c.steps).toContain("Advertising → Coupons");
    expect(b).toMatchObject({ kind: "brand_promo", mode: "manual" });
    expect(b.summary).toContain("about 3,500 looked and left");
    expect(b.items.map((i) => i.label)).toContain("Cart abandoners");
  });
  it("no brand promotions without Brand Registry or real traffic", () => {
    expect(promoJobs({ country: "US", biz, now: dec8, brandRegistry: false }).map((j) => j.kind)).toEqual(["coupon"]);
    expect(promoJobs({ country: "IN", now: dec8 })).toEqual([]);
  });
});
