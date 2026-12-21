import { describe, expect, it } from "vitest";
import { beforeYouShip, kitProgress, kitText, launchBids, matchKit, newKit, ninetyDayPlan, phaseOf, titleMatch } from "./launch-kit";

const NOW = new Date("2026-12-21T10:00:00Z");

describe("ninetyDayPlan", () => {
  it("dates every step from the launch day, day 0 first, ending inside 90 days", () => {
    const p = ninetyDayPlan({ market: "US", launchDate: "2027-01-05", price: 39, hasBrandRegistry: true }, NOW);
    expect(p[0].day).toBe(0);
    expect(p[0].date).toBe("2027-01-05");
    expect(p.every((s) => s.day >= 0 && s.day <= 90)).toBe(true);
    expect(p.map((s) => s.day)).toEqual([...p.map((s) => s.day)].sort((a, b) => a - b));
    const d14 = p.find((s) => s.day === 14)!;
    expect(d14.date).toBe("2027-01-19");
  });

  it("day 0 has the two launch campaigns lib/launch.ts builds and a coupon with the price", () => {
    const p = ninetyDayPlan({ market: "US", launchDate: "2027-03-01", price: 40 }, NOW);
    const day0 = p.filter((s) => s.day === 0);
    expect(day0.filter((s) => s.area === "ads" && /campaign/.test(s.title))).toHaveLength(2);
    expect(day0.find((s) => s.area === "ads" && /suggested keywords/.test(s.title))!.detail).toMatch(/exact/);
    expect(day0.find((s) => s.job === "coupon")!.detail).toMatch(/\$4\.00–\$6\.00 off \$40\.00/);
  });

  it("Brand Registry decides between Vine and applying for Brand Registry", () => {
    expect(ninetyDayPlan({ launchDate: "2027-03-01", hasBrandRegistry: true }, NOW).some((s) => /Vine/.test(s.title))).toBe(true);
    const no = ninetyDayPlan({ launchDate: "2027-03-01", hasBrandRegistry: false }, NOW);
    expect(no.some((s) => /Vine/.test(s.title))).toBe(false);
    expect(no.some((s) => /Apply for Brand Registry/.test(s.title))).toBe(true);
  });

  it("maps steps to Rocco's jobs across all 90 days, labelled by day", () => {
    const p = ninetyDayPlan({ launchDate: "2027-03-01", hasBrandRegistry: true }, NOW);
    const jobs = (d: number) => p.filter((s) => s.day === d).map((s) => s.job);
    expect(jobs(3)).toContain("bids_up");
    expect(jobs(7)).toContain("negatives");
    expect(jobs(14)).toEqual(expect.arrayContaining(["new_campaign", "bids_down"]));
    expect(jobs(28)).toContain("negatives");
    expect(jobs(30)).toEqual(expect.arrayContaining(["bids_down", "restock", "listings"]));
    expect(jobs(35)).toContain("defense");
    expect(jobs(45)).toContain("placement");
    expect(jobs(56)).toContain("bids_up");
    expect(jobs(60)).toContain("rank");
    expect(jobs(75)).toContain("daypart");
    // Never "Week N": every step after launch day says "Day N".
    expect(p.filter((s) => s.day > 0).every((s) => s.title.startsWith(`Day ${s.day}:`))).toBe(true);
    expect(p.some((s) => /Week \d/.test(s.title))).toBe(false);
    expect(new Set(p.map((s) => s.id)).size).toBe(p.length);
  });

  it("works the bid ceiling backwards from price × conversion × ACoS: a $35–40 product stays under $1", () => {
    for (const price of [35, 38, 40]) expect(launchBids({ price }).ceiling).toBeLessThanOrEqual(1);
    const b = launchBids({ price: 38 });
    expect(b.ceiling).toBe(0.93); // 38 × 7% × 35%
    expect(b.auto).toBe(0.74);
    expect(b.broad).toBe(0.65);
    expect(launchBids({ price: 38, margin: 0.3 }).ceiling).toBe(0.8); // break-even 30% < 35%
    expect(launchBids({ price: 38, margin: 0.3 }).steadyAcos).toBe(0.21);
    expect(launchBids({ price: 500 }).ceiling).toBe(3); // the hard cap from lib/launch.ts
    expect(launchBids({ price: 5 }).ceiling).toBe(0.2); // floor
    const p = ninetyDayPlan({ launchDate: "2027-03-01", price: 38 }, NOW);
    expect(p.find((s) => s.id === "ceiling")!.title).toBe("Your bid ceiling: $0.93 a click");
    expect(p.find((s) => s.id === "exact")!.detail).toMatch(/\$0\.93, whichever is lower/);
  });

  it("phases and progress: day N of 90, what's next, launching in N days", () => {
    expect(phaseOf(0).id).toBe("launch");
    expect(phaseOf(20).id).toBe("learn");
    expect(phaseOf(45).id).toBe("grow");
    expect(phaseOf(80).id).toBe("profit");
    const p = ninetyDayPlan({ launchDate: "2027-01-01" }, NOW);
    const before = kitProgress(p, "2027-01-01", NOW);
    expect(before.before).toBe(11);
    expect(before.next[0].day).toBe(0);
    const mid = kitProgress(p, "2027-01-01", new Date("2027-01-10T09:00:00Z"));
    expect(mid.day).toBe(9);
    expect(mid.phase.id).toBe("launch");
    expect(mid.next[0].day).toBe(10);
    expect(mid.overdue.every((s) => s.day < 9)).toBe(true);
  });

  it("adds the first season moment inside 90 days for the marketplace (Mother's Day US in May)", () => {
    const p = ninetyDayPlan({ market: "US", launchDate: "2027-04-01" }, NOW);
    const s = p.filter((x) => x.area === "season");
    expect(s).toHaveLength(2);
    expect(s[0].title).toMatch(/Mother's Day/);
    // Mother's Day 2027 (US) = May 9 → coupon 5 days before = day 33 (May 4).
    expect(s.find((x) => x.job === "coupon")!.date).toBe("2027-05-04");
  });

  it("uses today when the launch date is missing or broken", () => {
    expect(ninetyDayPlan({ launchDate: "soon" }, NOW)[0].date).toBe("2026-12-21");
  });
});

describe("beforeYouShip", () => {
  it("marks barcode and Brand Registry done when the seller has them", () => {
    const c = beforeYouShip({ hasGtin: true, hasBrandRegistry: true, claims: "Bamboo cutting board, 3 sizes" });
    expect(c.find((x) => x.id === "gtin")!.status).toBe("done");
    expect(c.find((x) => x.id === "brand")!.status).toBe("done");
    expect(c.find((x) => x.id === "text")!.status).toBe("done");
  });

  it("flags gated categories, children's rules (US: CPSC) and batteries", () => {
    const c = beforeYouShip({ category: "Kids toy with rechargeable battery", market: "US" });
    expect(c.find((x) => x.id === "category")!.status).toBe("warn");
    expect(c.find((x) => x.id === "children")!.detail).toMatch(/CPSC/);
    expect(c.find((x) => x.id === "hazmat")).toBeTruthy();
    expect(beforeYouShip({ category: "toy", market: "UK" }).find((x) => x.id === "children")!.detail).toMatch(/UKCA/);
  });

  it("blocks listing text Amazon removes and sorts blocks first", () => {
    const c = beforeYouShip({ claims: "Cures arthritis pain. Free shipping!" });
    expect(c[0].status).toBe("block");
    expect(c.filter((x) => x.id.startsWith("text:")).length).toBeGreaterThanOrEqual(2);
  });

  it("drops FBA steps for sellers who ship themselves", () => {
    expect(beforeYouShip({ fba: false }).some((x) => x.id === "labels")).toBe(false);
    expect(beforeYouShip({}).some((x) => x.id === "labels")).toBe(true);
  });
});

describe("saved kits", () => {
  it("newKit trims and validates", () => {
    expect(newKit({})).toBe("Give your product a name.");
    const k = newKit({ name: "  Bamboo board ", price: "39.999", launchDate: "2027-13-40", bullets: "a\n\nb", studioSku: "link-NEW1A2B3C4", market: "uk" }, NOW);
    if (typeof k === "string") throw new Error(k);
    expect(k.name).toBe("Bamboo board");
    expect(k.price).toBe(40);
    expect(k.launchDate).toBeUndefined();
    expect(k.copy?.bullets).toEqual(["a", "b"]);
    expect(k.studioSku).toBe("link-NEW1A2B3C4");
    expect(k.market).toBe("UK");
    expect(newKit({ name: "x", studioSku: "../../etc" }, NOW)).toMatchObject({ studioSku: undefined });
  });

  it("kitText joins the copy", () => {
    expect(kitText({ copy: { title: "T", bullets: ["b1"], searchTerms: "s" } })).toBe("T\nb1\ns");
  });

  it("matches a kit to the live product by title words", () => {
    expect(titleMatch("Bamboo Cutting Board Set", "Organic bamboo cutting board for kitchen, set of 3")).toBe(1);
    const products = [{ sku: "A", title: "Steel water bottle 32oz" }, { sku: "B", title: "Bamboo cutting board for kitchen, 3 sizes" }];
    expect(matchKit({ name: "Bamboo cutting board" }, products)?.sku).toBe("B");
    expect(matchKit({ name: "Yoga mat" }, products)).toBeNull();
    expect(matchKit({ name: "Yoga mat", live: { account: "x", sku: "A", at: "" } }, products)?.sku).toBe("A");
  });
});
