import { describe, expect, it } from "vitest";
import { ALL_PLANS_LINE, PLAN_ORDER, planCards } from "./plan-cards";
import { COMPARE_ROWS } from "./plan-compare";
import { dollars, PLAN, PRICE, RESELLER_PRICE } from "./pricing";
import { GUARANTEE_DAYS } from "./guarantee";
import { AGENCY, agencyPrice, can, FULL_ONLY, RESELLER } from "./tier";

const byKey = (p: "annual" | "monthly", seats?: number) => Object.fromEntries(planCards(p, { seats }).map((c) => [c.key, c]));

describe("/pricing plan chooser cards", () => {
  it("shows the three plans in order: Reseller, Hire Rocco, Agency", () => {
    expect(planCards("annual").map((c) => c.name)).toEqual([RESELLER.name, "Hire Rocco", AGENCY.name]);
    expect(PLAN_ORDER).toEqual(["reseller", "full", "agency"]);
  });

  it("yearly prices come from the constants", () => {
    const c = byKey("annual");
    expect(c.reseller.price).toBe(RESELLER_PRICE.perMonthAnnual);
    expect(c.reseller.bill).toContain(RESELLER_PRICE.annual);
    expect(c.full.price).toBe(PRICE.perMonthAnnual);
    expect(c.full.bill).toContain(PRICE.annual);
    expect(c.agency.price).toBe(dollars(AGENCY.bands[0].perMonthYearlyCents));
    expect(c.agency.bill).toContain(dollars(agencyPrice(AGENCY.minSeats, "annual").total));
    // today's numbers, so a silent constant change shows up here
    expect([c.reseller.price, c.full.price, c.agency.price]).toEqual(["$83", "$233", "$149"]);
    expect(c.reseller.bill).toContain("2 months free");
    expect(c.full.bill).toContain("2 months free");
  });

  it("monthly prices come from the constants", () => {
    const c = byKey("monthly");
    expect(c.reseller.price).toBe(RESELLER_PRICE.monthly);
    expect(c.full.price).toBe(PRICE.monthly);
    expect(c.agency.price).toBe(dollars(AGENCY.bands[0].monthlyCents));
    expect([c.reseller.price, c.full.price, c.agency.price]).toEqual(["$99", "$279", "$179"]);
    expect(c.full.bill).not.toContain("months free");
  });

  it("agency card follows the seats band and states the 50+ floor", () => {
    expect(byKey("annual", 30).agency.price).toBe("$119");
    expect(byKey("annual", 60).agency.price).toBe("$99");
    expect(byKey("monthly", 60).agency.price).toBe("$119");
    expect(byKey("annual", 30).agency.bill).toContain(dollars(30 * AGENCY.bands[1].annualCents));
    expect(byKey("annual").agency.features[0]).toBe("From $99/account at 50+ accounts");
  });

  it("uses local Hire Rocco prices when the visitor has them", () => {
    const c = Object.fromEntries(planCards("annual", { hireLocal: { annual: "₹1,00,000", monthly: "₹10,000", perMonthAnnual: "₹8,333" } }).map((x) => [x.key, x]));
    expect(c.full.price).toBe("₹8,333");
    expect(c.reseller.price).toBe(RESELLER_PRICE.perMonthAnnual);
  });

  it("each card has a who-line and 4–6 features; only Hire Rocco carries the badge", () => {
    for (const c of planCards("annual")) {
      expect(c.who.length).toBeGreaterThan(10);
      expect(c.features.length).toBeGreaterThanOrEqual(4);
      expect(c.features.length).toBeLessThanOrEqual(6);
    }
    expect(planCards("annual").filter((c) => c.badge).map((c) => c.key)).toEqual(["full"]);
    expect(ALL_PLANS_LINE).toContain(`${GUARANTEE_DAYS}-day money-back guarantee`);
  });
});

describe("/pricing comparison table", () => {
  const row = (l: string) => COMPARE_ROWS.find((r) => r.label === l)!;
  it("feature rows follow the plan gate (can / FULL_ONLY)", () => {
    expect(FULL_ONLY).toContain("ads");
    expect(row("Ad jobs: bids, negatives, budgets").cells).toEqual({ reseller: "—", full: "✓", agency: "✓" });
    expect(row("Listing copy, A+ and listing images").cells).toEqual({ reseller: "—", full: "✓", agency: "✓" });
    for (const l of ["Buy Box lost: price match inside your min and max", "Aged stock: price drop or removal order", "One-tap restock", "Sourcing ROI check", "Profit per SKU"]) expect(row(l).cells).toEqual({ reseller: "✓", full: "✓", agency: "✓" });
    expect(can({ tier: "reseller" }, "autopilot_ads")).toBe(false);
    expect(row("Autopilot").cells.reseller).toBe("You approve every change");
    expect(row("Autopilot").cells.full).toContain("Inside guardrails");
  });
  it("prices and accounts match the constants", () => {
    expect(row("Price").cells.full).toBe(`${PRICE.annual}/yr or ${PRICE.monthly}/mo`);
    expect(row("Price").cells.reseller).toBe(`${RESELLER_PRICE.annual}/yr or ${RESELLER_PRICE.monthly}/mo`);
    expect(row("Price").cells.agency).toContain("$99–$149");
    expect(row("Amazon accounts").cells.full).toBe("3 included, +$49/mo each extra");
    expect(row("Money-back guarantee").cells.agency).toBe(`${PLAN.guaranteeDays} days`);
  });
});
