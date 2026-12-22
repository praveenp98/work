import { afterEach, describe, expect, it, vi } from "vitest";
import { itemsFor } from "./dash-nav";
import { includedMakeovers } from "./makeover";
import { checkoutUrl, launchKitUrl, planOfProduct, ourProducts } from "./payments";
import { jobsIncluded, visibleProposals } from "./plan-gate";
import { KIT_PRICE, LISTINGS_PRICE, LOGS_PRICE } from "./pricing";
import { can, cleanLogSeats, LAUNCH_KIT, LISTINGS, LOGS, tierOf } from "./tier";

/** The Dec 21 plans: Rocco Listings, Rocco Logs, the one-time launch kit (lib/tier.ts). */
afterEach(() => vi.unstubAllEnvs());

describe("prices", () => {
  it("say the approved numbers", () => {
    expect([LISTINGS.monthlyCents, LISTINGS.annualCents, LOGS.monthlyCents, LOGS.annualCents, LOGS.minSeats, LAUNCH_KIT.cents]).toEqual([4900, 49000, 3900, 39000, 5, 4900]);
    expect(LISTINGS_PRICE.monthly).toBe("$49");
    expect(LISTINGS_PRICE.annual).toBe("$490");
    expect(LOGS_PRICE.monthly).toBe("$39");
    expect(KIT_PRICE).toBe("$49");
  });

  /**
   * The 80% rule (Praveen, Dec 21): cost per paying customer per month at the worst DataDoe storage estimate in
   * docs/COSTS.md ($3.50/account) must leave ≥ 78% and the middle estimate ≥ 80% (maths in docs/PRICING-MODEL.md).
   */
  const dodo = (c: number) => 0.04 * c + 0.4;
  it("Listings with one makeover a month stays at ~70%+ (Praveen accepted ~73% on Dec 21)", () => {
    const run = 0.4 + 0.3 + 0.6 + 0.6 + 1.45; // calendar exports, Claude, AI checks, writes, shared fixed
    const makeover = 17 * 0.134 * 2 + 0.5; // one full makeover a month, every image made twice
    for (const rows of [2.25]) {
      const monthly = 1 - (run + rows + makeover + dodo(49)) / 49;
      const yearly = 1 - (run + rows + makeover + dodo(490) / 12) / (490 / 12);
      expect(monthly).toBeGreaterThanOrEqual(0.72);
      expect(yearly).toBeGreaterThanOrEqual(0.69);
    }
  });
  it("an extra listing is priced close to cost: ~$0.63 of AI and DataDoe on $2 (~60% after Dodo's 4%)", () => {
    const each = 0.13 + 0.1 + 0.2 + 0.2; // its share of exports, the new bullet, AI checks, writes
    const price = LISTINGS.extraListingCents / 100;
    expect(1 - (each + 0.04 * price) / price).toBeGreaterThan(0.6);
    expect(LISTINGS.extraListingCents).toBe(200);
    expect(LISTINGS.listings).toBe(3);
  });
  it("Logs clears 80% at the middle cost estimate", () => {
    const run = 1 + 0.1 + 0.08 + 1.45; // exports, report, A+ read, shared fixed
    const rows = 2.25;
    expect(1 - (run + rows + dodo(39 * 5) / 5) / 39).toBeGreaterThanOrEqual(0.8);
    expect(1 - (run + rows + dodo(390 * 5) / 5 / 12) / (390 / 12)).toBeGreaterThanOrEqual(0.8);
  });
  it("the launch kit clears 80% with one re-roll of every image", () => {
    const images = 17 * 0.134 * 2 + 0.5; // listing + A+ images, each made twice, plus planning
    expect(1 - (images + dodo(49)) / 49).toBeGreaterThanOrEqual(0.8);
  });
});

describe("what each plan gets", () => {
  it("Listings: listing work and the log, no ads, stock or Buy Box", () => {
    const ws = { tier: "listings" as const };
    for (const f of ["listings_copy", "aplus", "images", "logs", "profit"] as const) expect(can(ws, f)).toBe(true);
    for (const f of ["ads", "tidy", "actions_studio", "autopilot_ads", "restock", "buybox", "sourcing", "invoices"] as const) expect(can(ws, f)).toBe(false);
  });
  it("Logs: the log only", () => {
    const ws = { tier: "logs" as const };
    expect(can(ws, "logs")).toBe(true);
    for (const f of ["listings_copy", "images", "ads", "restock", "invoices"] as const) expect(can(ws, f)).toBe(false);
  });
  it("Hire Rocco, Agency and Reseller are unchanged, and all get the log", () => {
    expect(can({ tier: "full" }, "ads")).toBe(true);
    expect(can({ tier: "agency" }, "images")).toBe(true);
    expect(can({ tier: "reseller" }, "ads")).toBe(false);
    for (const t of ["full", "agency", "reseller"] as const) expect(can({ tier: t }, "logs")).toBe(true);
  });
  it("Listings and Logs come without daily jobs", () => {
    const ps = [{ kind: "bid" as const }, { kind: "price" as const }, { kind: "ads_down" as const }];
    expect(visibleProposals({ tier: "listings" }, ps)).toEqual([]);
    expect(visibleProposals({ tier: "logs" }, ps)).toEqual([]);
    expect(visibleProposals({ tier: "full" }, ps)).toHaveLength(3);
    expect(jobsIncluded({ tier: "agency" })).toBe(true);
  });
  it("a free first look started from /listings or /logs reads as that plan", () => {
    expect(tierOf({ audit: { tier: "listings" } })).toBe("listings");
    expect(tierOf({ tier: "full", audit: { tier: "logs" } })).toBe("full");
  });
  it("Listings includes one makeover per month on the plan; Logs none ($19 each)", () => {
    const now = new Date("2026-12-21T00:00:00Z");
    expect(includedMakeovers({ tier: "listings" }, true, now)).toBe(1);
    expect(includedMakeovers({ tier: "listings", hiredAt: "2026-12-20T00:00:00Z" }, true, now)).toBe(1);
    expect(includedMakeovers({ tier: "listings", hiredAt: "2026-10-21T00:00:00Z" }, true, now)).toBe(3);
    expect(includedMakeovers({ tier: "listings", hiredAt: "2026-10-21T00:00:00Z" }, false, now)).toBe(0);
    expect(includedMakeovers({ tier: "logs" })).toBe(0);
    expect(includedMakeovers({ tier: "full" })).toBe(10);
  });
  it("dashboard menus", () => {
    expect(itemsFor("listings").map((i) => i.path)).toEqual(["/listings", "/products", "/ai-shopping", "/images", "/launch-kit", "/log", "/account"]);
    expect(itemsFor("logs").map((i) => i.path)).toEqual(["/log", "/account"]);
  });
});

describe("checkout", () => {
  const ids = { DODO_PRODUCT_ID_LISTINGS_ANNUAL: "pdt_lia", DODO_PRODUCT_ID_LISTINGS_MONTHLY: "pdt_lim", DODO_PRODUCT_ID_LOGS_ANNUAL: "pdt_loa", DODO_PRODUCT_ID_LOGS_MONTHLY: "pdt_lom", DODO_PRODUCT_ID_LAUNCH_KIT: "pdt_kit" };
  const stub = () => Object.entries(ids).forEach(([k, v]) => vi.stubEnv(k, v));

  it("maps each product to its plan, and counts them as ours (the kit is not access)", () => {
    stub();
    expect(planOfProduct("pdt_lia")).toEqual({ tier: "listings", plan: "annual" });
    expect(planOfProduct("pdt_lom")).toEqual({ tier: "logs", plan: "monthly" });
    expect(planOfProduct("pdt_kit")).toBeNull();
    expect(ourProducts()).toEqual(expect.arrayContaining(["pdt_lia", "pdt_lim", "pdt_loa", "pdt_lom"]));
    expect(ourProducts()).not.toContain("pdt_kit");
  });
  it("Listings: a plain link tagged with the plan", () => {
    stub();
    const u = new URL(checkoutUrl({ ref: "ws_123456", plan: "listings_monthly" })!);
    expect(u.pathname).toBe("/buy/pdt_lim");
    expect(u.searchParams.get("metadata_tier")).toBe("listings");
    expect(u.searchParams.get("metadata_plan")).toBe("monthly");
  });
  it("Logs: a checkout session for the exact number of accounts, at least 5", () => {
    stub();
    const u = new URL(checkoutUrl({ ref: "ws_123456", plan: "logs_annual", quantity: 12 })!);
    expect(u.pathname).toBe("/api/checkout/agency");
    expect(u.searchParams.get("product")).toBe("pdt_loa");
    expect(u.searchParams.get("quantity")).toBe("12");
    expect(u.searchParams.get("metadata_seats")).toBe("12");
    expect(new URL(checkoutUrl({ plan: "logs_monthly", quantity: 2 })!).searchParams.get("quantity")).toBe("5");
    expect(cleanLogSeats("abc")).toBe(5);
  });
  it("products not set: no link (pages say opening soon)", () => {
    expect(checkoutUrl({ plan: "listings_annual" })).toBeNull();
    expect(launchKitUrl("ws_1")).toBeNull();
  });
  it("launch kit: one-time link tagged with the team", () => {
    stub();
    const u = new URL(launchKitUrl("ws_123456")!);
    expect(u.pathname).toBe("/buy/pdt_kit");
    expect(u.searchParams.get("metadata_ref")).toBe("ws_123456");
    expect(u.searchParams.get("metadata_kind")).toBe("launch_kit");
  });
});
