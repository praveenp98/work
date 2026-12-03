import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HISTORY_POINTS, lossReasons, notePrices, readOnlyOf, repricerSuspected, type PricePoint } from "./repricer";
import { buyBoxItems, parseCompetitive, type StockRow } from "./reseller";

const fx = JSON.parse(readFileSync("fixtures/reseller-price-history.json", "utf8")) as { now: string; skus: Record<string, PricePoint[]> };
const NOW = new Date(fx.now);
const OWN = "AOWNSELLER0001";
const cs = parseCompetitive(JSON.parse(readFileSync("fixtures/datadoe-competitive-summary.json", "utf8")).result);
const S = (sku: string, o: Partial<StockRow> = {}): StockRow => ({ sku, asin: "B000000001", name: sku, avail: 10, t30: 30, inbound: 0, a91: 0, a181: 0, a271: 0, a366: 0, ais: 0, storage: 0, ...o });

describe("repricer detection from the price history (fixtures/reseller-price-history.json)", () => {
  it("two changes Rocco didn't make within 48 h → suspected", () => {
    expect(repricerSuspected(fx.skus.FLIPPING, NOW)).toMatchObject({ suspected: true, why: expect.stringContaining("2 times in the last 48 hours") });
  });
  it("changed back within hours of a Rocco price → suspected", () => {
    const s = repricerSuspected(fx.skus.REVERTED, NOW);
    expect(s.suspected).toBe(true);
    expect(s.why).toBe("Changed back to 34.99 within 6 h of Rocco setting 32.99");
  });
  it("steady prices, old flips, Rocco's own changes and a move days later → not suspected", () => {
    for (const k of ["STEADY", "OLD_FLIPS", "ROCCO_ONLY", "MOVED_LATER"]) expect(repricerSuspected(fx.skus[k], NOW).suspected, k).toBe(false);
    expect(repricerSuspected(undefined, NOW).suspected).toBe(false);
  });
  it("the team's toggle makes every SKU read-only; otherwise evidence decides", () => {
    expect(readOnlyOf(true, fx.skus.STEADY, NOW)).toEqual({ readOnly: true, why: "You use a repricer (your setting)" });
    expect(readOnlyOf(false, fx.skus.STEADY, NOW)).toEqual({ readOnly: false });
    expect(readOnlyOf(undefined, fx.skus.FLIPPING, NOW).why).toMatch(/^Looks like a repricer: /);
  });
});

describe("notePrices keeps a small history", () => {
  it("stores only changes (plus every Rocco write), oldest first, at most 14 points", () => {
    let h = notePrices(undefined, [{ sku: "A", price: 10 }, { sku: "B", price: undefined }, { sku: "C", price: 0 }], "2026-12-01T00:00:00.000Z");
    h = notePrices(h, [{ sku: "A", price: 10 }], "2026-12-01T06:00:00.000Z"); // same price: not stored
    h = notePrices(h, [{ sku: "A", price: 10 }], "2026-12-01T07:00:00.000Z", "rocco"); // Rocco's write: always stored
    h = notePrices(h, [{ sku: "A", price: 10.001 }], "2026-12-01T07:30:00.000Z"); // under half a cent: the same price
    h = notePrices(h, [{ sku: "A", price: 9.49 }], "2026-12-01T08:00:00.000Z");
    expect(Object.keys(h)).toEqual(["A"]);
    expect(h.A).toEqual([{ at: "2026-12-01T00:00:00.000Z", p: 10 }, { at: "2026-12-01T07:00:00.000Z", p: 10, by: "rocco" }, { at: "2026-12-01T08:00:00.000Z", p: 9.49 }]);
    for (let i = 0; i < 30; i++) h = notePrices(h, [{ sku: "A", price: 10 + i }], new Date(Date.UTC(2026, 11, 2, i)).toISOString());
    expect(h.A).toHaveLength(HISTORY_POINTS);
    expect(h.A.at(-1)!.p).toBe(39);
  });
  it("never writes an observation older than the last point", () => {
    const h = notePrices({ A: [{ at: "2026-12-02T00:00:00.000Z", p: 5 }] }, [{ sku: "A", price: 6 }], "2026-12-01T00:00:00.000Z");
    expect(h.A).toHaveLength(1);
  });
});

describe("why a read-only SKU keeps losing (from the competitive summary fixture)", () => {
  const items = buyBoxItems([S("LOST", { asin: "B0SYNTH001", price: 35.5 }), S("NONE", { asin: "1950045226", price: 15 }), S("GONE", { asin: "B0HK36NFVG", price: 21 })], cs, OWN);
  const by = (sku: string) => items.find((i) => i.sku === sku)!;
  it("price above the featured offer, by how much", () => {
    const r = lossReasons(by("LOST"));
    expect(r.map((x) => x.code)).toEqual(["above"]);
    expect(r[0].text).toBe("Your price is 2.00 above the featured offer (you 34.99, featured 32.99)");
  });
  it("at the min price floor", () => {
    expect(lossReasons({ ...by("LOST"), min: 34.99 }).map((x) => x.code)).toEqual(["at_min"]);
  });
  it("no featured offer at all / our offer not among Amazon's offers", () => {
    expect(lossReasons(by("NONE")).map((x) => x.code)).toEqual(["no_featured"]);
    expect(by("GONE").ownSeen).toBe(false);
    expect(lossReasons(by("GONE")).map((x) => x.code)).toContain("not_in_offers");
  });
  it("FBM vs an FBA winner, and price isn't the reason", () => {
    const r = lossReasons({ state: "lost", price: 30, ownShip: 0, ownFba: false, ownSeen: true, winner: { landed: 32.99, fba: true } });
    expect(r.map((x) => x.code)).toEqual(["fbm_vs_fba"]);
    expect(lossReasons({ state: "lost", price: 30, ownFba: true, ownSeen: true, winner: { landed: 32.99, fba: true } }).map((x) => x.code)).toEqual(["price_not_why"]);
  });
  it("inactive or suppressed listing from the listings snapshot comes first; won SKUs get no reasons", () => {
    const r = lossReasons({ ...by("LOST"), listingStatus: "Inactive" });
    expect(r[0]).toMatchObject({ code: "inactive" });
    expect(lossReasons({ state: "won", price: 10, winner: { landed: 9, fba: true } })).toEqual([]);
  });
});
