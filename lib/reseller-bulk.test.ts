import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { breakEven, matchPrice, parseFees, publicSourcingInput, PUBLIC_SOURCING, type FeeQuote } from "./reseller";
import { bulkPlan, checkMinMaxRule, IMPORT_TEMPLATE, mapHeaders, matchImport, parseImport, ruleMinMax, rulePreview, type BulkCandidate } from "./reseller-bulk";

const feeFx = JSON.parse(readFileSync("fixtures/datadoe-fees-estimate.json", "utf8")).result;

describe("bulk approve: which SKUs go, which are skipped and why", () => {
  const C = (sku: string, o: Partial<BulkCandidate> = {}): BulkCandidate => {
    const base = { sku, state: "lost", price: 20, min: 15, max: 25, ...o };
    return { ...base, match: o.match ?? matchPrice({ current: base.price, featuredLanded: 18, min: base.min, max: base.max }) };
  };
  it("matches every lost/shared SKU inside min/max; skips read-only, no min, no match, recent, won", () => {
    const p = bulkPlan([
      C("OK1"), C("OK2", { state: "shared" }), C("WON", { state: "won" }), C("RO", { readOnly: true, readOnlyWhy: "Looks like a repricer: x" }),
      C("NOMIN", { min: undefined }), C("ATMIN", { min: 20 }), C("RECENT"), C("OK1"),
    ], { room: 100, recent: [{ sku: "RECENT", price: 18 }] });
    expect(p.go).toEqual([{ sku: "OK1", from: 20, to: 18 }, { sku: "OK2", from: 20, to: 18 }]);
    expect(p.skipped).toEqual([
      { sku: "RO", why: "Read-only: Looks like a repricer: x" },
      { sku: "NOMIN", why: "No minimum price set" },
      { sku: "ATMIN", why: "The featured price is below your minimum (20.00): matching would cost you money" },
      { sku: "RECENT", why: "Already sent in the last 10 minutes" },
    ]);
  });
  it("respects the daily write limit and the list the seller saw", () => {
    const items = ["A", "B", "C", "D"].map((s) => C(s));
    const p = bulkPlan(items, { room: 2 });
    expect(p.go.map((g) => g.sku)).toEqual(["A", "B"]);
    expect(p.skipped).toEqual([{ sku: "C", why: expect.stringMatching(/Daily safety limit/) }, { sku: "D", why: expect.stringMatching(/Daily safety limit/) }]);
    expect(bulkPlan(items, { room: 10, only: ["B", "D"] }).go.map((g) => g.sku)).toEqual(["B", "D"]);
    expect(bulkPlan(items, { room: 0 }).go).toEqual([]);
  });
});

describe("min/max by rule", () => {
  const q: FeeQuote = { price: 20, referral: 3, total: 8 }; // 15% referral, 5.00 fixed
  it("min = cost + Amazon fees + X% ROI; X = 0 equals break-even", () => {
    // (10 × 1.2 + 5) / 0.85 = 20.0000 → 20.00; check: 20 − 3 − 5 − 10 = 2 = 20% of 10
    expect(ruleMinMax(10, q, { roiPct: 20, maxMode: "none" })).toEqual({ min: 20 });
    expect((ruleMinMax(10, q, { roiPct: 0, maxMode: "none" }) as { min: number }).min).toBe(breakEven(10, q));
  });
  it("max = min × Y or today's price × Y (never below min)", () => {
    expect(ruleMinMax(10, q, { roiPct: 20, maxMode: "min", y: 1.5 })).toEqual({ min: 20, max: 30 });
    expect(ruleMinMax(10, q, { roiPct: 20, maxMode: "price", y: 1.2 }, 25)).toEqual({ min: 20, max: 30 });
    expect(ruleMinMax(10, q, { roiPct: 20, maxMode: "price", y: 1.2 }, 10)).toEqual({ min: 20, max: 20 });
    expect(ruleMinMax(10, q, { roiPct: 20, maxMode: "price", y: 1.2 })).toEqual({ min: 20 });
  });
  it("works on Amazon's real fee quote shape (fixtures/datadoe-fees-estimate.json)", () => {
    const m = parseFees(feeFx, { "1950045226": 21.21, DHWJ: 15, B09CG5ZBRH: 20 });
    const fq = m.get("1950045226")!;
    const id = fq.referral;
    const r = ruleMinMax(8, fq, { roiPct: 30, maxMode: "none" });
    expect("min" in r && r.min > 8).toBe(true);
    // At the new min the ROI is at least 30%: price − fees(price) − cost ≥ 0.3 × cost.
    if ("min" in r) { const rate = fq.referral / fq.price, fixed = fq.total - fq.referral; expect(r.min - (r.min * rate + fixed) - 8).toBeGreaterThanOrEqual(2.4 - 0.01); }
    expect(id).toBeTruthy();
  });
  it("skips SKUs with no cost or no fee quote; validates the rule", () => {
    const rows = rulePreview([{ sku: "A", name: "A", cost: 10, price: 25, min: 12 }, { sku: "B", name: "B", price: 9 }, { sku: "C", name: "C", cost: 4, price: 9 }], new Map([["A", q]]), { roiPct: 20, maxMode: "min", y: 2 });
    expect(rows[0]).toMatchObject({ sku: "A", oldMin: 12, min: 20, max: 40 });
    expect(rows[1].skip).toMatch(/No buy cost/);
    expect(rows[2].skip).toBe("Amazon didn't return a fee estimate");
    expect(checkMinMaxRule({ roiPct: -1, maxMode: "none" })).toMatch(/ROI/);
    expect(checkMinMaxRule({ roiPct: 20, maxMode: "min", y: 0.5 })).toMatch(/multiplier/);
    expect(checkMinMaxRule({ roiPct: 20, maxMode: "none" })).toBeNull();
  });
});

describe("CSV import of costs and min/max", () => {
  it("maps Rocco's template and common sourcing/repricer headers, any case", () => {
    expect(mapHeaders(["SKU", "ASIN", "Cost", "Min", "Max"])).toEqual({ sku: "SKU", asin: "ASIN", cost: "Cost", min: "Min", max: "Max" });
    expect(mapHeaders(["Seller SKU", "asin", "Buy Cost", "Minimum Price", "Maximum Price"])).toEqual({ sku: "Seller SKU", asin: "asin", cost: "Buy Cost", min: "Minimum Price", max: "Maximum Price" });
    expect(mapHeaders(["seller_sku", "UNIT COST", "min price", "MAX PRICE"])).toEqual({ sku: "seller_sku", cost: "UNIT COST", min: "min price", max: "MAX PRICE" });
    expect(mapHeaders(["sku", "COGS"])).toEqual({ sku: "sku", cost: "COGS" });
    expect(parseImport(IMPORT_TEMPLATE).rows).toEqual([{ line: 2, sku: "MY-SKU-1", asin: "B0XXXXXXXX", cost: 8.5, min: 14.99, max: 24.99 }]);
  });
  it("reads a repricer export (fixtures/reseller-import-repricer-export.csv): bad rows explained, matched by SKU or ASIN", () => {
    const p = parseImport(readFileSync("fixtures/reseller-import-repricer-export.csv", "utf8"));
    expect(p.fields).toEqual(["sku", "asin", "cost", "min", "max"]);
    expect(p.errors).toEqual(["Line 6: HN-BAD-03 has a cost that isn't a price.", "Line 7: HN-FLIP-04 has min above max."]);
    expect(p.rows.map((r) => r.sku ?? r.asin)).toEqual(["HN-JOURNAL-01", "hn-planner-02", "B0HK36NFVG", "NOT-MINE-9"]);
    const mine = [
      { sku: "HN-JOURNAL-01", asin: "1950045234", name: "Journal" }, { sku: "HN-PLANNER-02", asin: "B0SYNTH001", name: "Planner" },
      { sku: "PEN-A", asin: "B0HK36NFVG", name: "Pens A" }, { sku: "PEN-B", asin: "B0HK36NFVG", name: "Pens B" },
    ];
    const m = matchImport(p.rows, mine);
    expect(m.matched).toEqual([
      { sku: "HN-JOURNAL-01", name: "Journal", by: "sku", cost: 8.5, min: 29.99, max: 49.99 },
      { sku: "HN-PLANNER-02", name: "Planner", by: "sku", cost: 12, max: 59 }, // SKU match ignores case; blank min left alone
      { sku: "PEN-A", name: "Pens A", by: "asin", cost: 4.1, min: 9.99 }, // one ASIN, two SKUs: both updated
      { sku: "PEN-B", name: "Pens B", by: "asin", cost: 4.1, min: 9.99 },
    ]);
    expect(m.unmatched.map((u) => u.sku)).toEqual(["NOT-MINE-9"]);
  });
  it("needs an id column and a value column", () => {
    expect(parseImport("name,cost\nx,1").errors[0]).toMatch(/No SKU or ASIN column/);
    expect(parseImport("sku,title\nx,y").errors[0]).toMatch(/No cost, min or max column/);
    expect(parseImport("sku\tcost\nA\t3.5").rows).toEqual([{ line: 2, sku: "A", cost: 3.5 }]); // tab separated
  });
});

describe("free public sourcing input", () => {
  it("caps at 10 lines, counts the rest as dropped", () => {
    const text = Array.from({ length: 13 }, (_, i) => `B0000000${String(i).padStart(2, "0")}, 5`).join("\n");
    const p = publicSourcingInput(text);
    expect(p.items).toHaveLength(PUBLIC_SOURCING.lines);
    expect(p.dropped).toBe(3);
    expect(publicSourcingInput("hello").items).toEqual([]);
  });
});
