import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import {
  agedPlan, boxState, breakEven, buyBoxCandidates, buyBoxItems, checkPriceWrite, checkRemoval, checkRule, dropPrice, matchPrice, minOf,
  parseCompetitive, parseFees, parseSourcing, parseStock, priceBody, removalBody, removalId, resellerLine, roiOf, sourcingCsv, sourcingResults,
  stockoutSoon, type StockRow,
} from "./reseller";
import { reversePlan } from "./undo";

const OWN = "AOWNSELLER0001";
const cs = parseCompetitive(JSON.parse(readFileSync("fixtures/datadoe-competitive-summary.json", "utf8")).result);
const feeFx = JSON.parse(readFileSync("fixtures/datadoe-fees-estimate.json", "utf8")).result;
const stockCsv = Papa.parse<Record<string, unknown>>(readFileSync("fixtures/fba-inventory-health.csv", "utf8"), { header: true, skipEmptyLines: true }).data;
const S = (sku: string, o: Partial<StockRow> = {}): StockRow => ({ sku, asin: "B000000001", name: sku, avail: 10, t30: 30, inbound: 0, a91: 0, a181: 0, a271: 0, a366: 0, ais: 0, storage: 0, ...o });

describe("Buy Box: parsing the real competitive summary", () => {
  it("reads featured offers with their page-view shares, lowest offers and the competitive price", () => {
    const won = cs.get("1950045234")!;
    expect(won.featured).toEqual([{ sellerId: OWN, listing: 39.9, ship: 0, landed: 39.9, fba: true, share: 99.99 }]);
    expect(won.offers.map((o) => o.fba)).toEqual([true, false]);
    const other = cs.get("B0HK36NFVG")!;
    expect(other.featured[0]).toMatchObject({ sellerId: "A3TATHROASWQUD", landed: 19.99, fba: true });
    expect(other.competitivePrice).toBe(20.99);
  });
  it("tells won, lost, none and unknown apart", () => {
    expect(boxState(cs.get("1950045234"), OWN)).toMatchObject({ state: "won", ours: 100 });
    const lost = boxState(cs.get("B0SYNTH001"), OWN);
    expect(lost).toMatchObject({ state: "lost", ours: 0, winner: { sellerId: "ABGVTD17BTZLW", landed: 32.99 }, own: { listing: 34.99 } });
    expect(boxState(cs.get("1950045226"), OWN).state).toBe("none"); // Amazon shows no featured offer at all
    expect(boxState(cs.get("1950045234"), undefined).state).toBe("unknown");
    expect(boxState(undefined, OWN).state).toBe("unknown");
  });
  it("shared: we hold some segments, someone else the rest", () => {
    const m = parseCompetitive({ success: [{ asin: "B000000009", response: { featuredBuyingOptions: [{ buyingOptionType: "New", segmentedFeaturedOffers: [
      { sellerId: OWN, fulfillmentType: "AFN", listingPrice: { amount: 10 }, shippingOptions: [], featuredOfferSegments: [{ segmentDetails: { glanceViewWeightPercentage: 60 } }] },
      { sellerId: "X", fulfillmentType: "MFN", listingPrice: { amount: 9 }, shippingOptions: [{ shippingOptionType: "DEFAULT", price: { amount: 0.5 } }], featuredOfferSegments: [{ segmentDetails: { glanceViewWeightPercentage: 40 } }] },
    ] }], lowestPricedOffers: [] } }], error: [{ asin: "B00000000E", message: "Invalid ASIN" }] });
    expect(boxState(m.get("B000000009"), OWN)).toMatchObject({ state: "shared", ours: 60, winner: { sellerId: "X", landed: 9.5 } });
    expect(m.get("B00000000E")?.error).toBe("Invalid ASIN");
  });
  it("job items: lost first, with our price and the winner; flags Amazon retail", () => {
    const rows = [S("WON", { asin: "1950045234", price: 39.9 }), S("LOST", { asin: "B0SYNTH001", price: 35.5 }), S("NONE", { asin: "1950045226", price: 15 })];
    const items = buyBoxItems(rows, cs, OWN);
    expect(items.map((i) => i.state)).toEqual(["lost", "none", "won"]);
    expect(items[0]).toMatchObject({ sku: "LOST", price: 34.99, ownShip: 0, winner: { landed: 32.99 } }); // live offer price beats the snapshot
    const amz = parseCompetitive({ success: [{ asin: "B000000003", response: { featuredBuyingOptions: [{ buyingOptionType: "New", segmentedFeaturedOffers: [{ sellerId: "ATVPDKIKX0DER", fulfillmentType: "AFN", listingPrice: { amount: 5 }, featuredOfferSegments: [] }] }] } }] });
    expect(buyBoxItems([S("A", { asin: "B000000003" })], amz, OWN)[0].amazonSells).toBe(true);
  });
  it("checks at most 20 in-stock SKUs, likely losses first", () => {
    const rows = Array.from({ length: 30 }, (_, i) => S(`S${i}`, { asin: `B0000000${String(i).padStart(2, "0")}`, price: 10, featured: 10, t30: i }));
    rows.push(S("SUSPECT", { asin: "B000000099", price: 12, featured: 10, t30: 0 }), S("EMPTY", { asin: "B000000098", avail: 0 }), S("BADASIN", { asin: "" }));
    const c = buyBoxCandidates(rows);
    expect(c).toHaveLength(20);
    expect(c[0].sku).toBe("SUSPECT");
    expect(c.some((x) => x.sku === "EMPTY" || x.sku === "BADASIN")).toBe(false);
  });
});

describe("match price stays inside the seller's min/max", () => {
  it("matches the featured landed price", () => {
    expect(matchPrice({ current: 34.99, featuredLanded: 32.99, min: 25, max: 40 })).toMatchObject({ ok: true, price: 32.99 });
    expect(matchPrice({ current: 34.99, featuredLanded: 32.99, min: 25, beat: true })).toMatchObject({ ok: true, price: 32.98 });
    expect(matchPrice({ current: 34.99, featuredLanded: 33.49, ownShip: 0.5, min: 25 })).toMatchObject({ ok: true, price: 32.99 }); // FBM: our shipping counts
  });
  it("never goes below min", () => {
    expect(matchPrice({ current: 34.99, featuredLanded: 20, min: 28 })).toMatchObject({ ok: true, price: 28, capped: "min" });
    expect(matchPrice({ current: 28, featuredLanded: 20, min: 28 })).toMatchObject({ ok: false });
    expect(matchPrice({ current: 27, featuredLanded: 20, min: 28 }).ok).toBe(false); // already under min: no raise from here
  });
  it("never above max, never a raise, never without a min", () => {
    expect(matchPrice({ current: 50, featuredLanded: 45, min: 10, max: 40 })).toMatchObject({ ok: true, price: 40, capped: "max" });
    expect(matchPrice({ current: 30, featuredLanded: 32.99, min: 10 }).ok).toBe(false);
    expect(matchPrice({ current: 30, featuredLanded: 25 })).toEqual({ ok: false, why: "Set your minimum price first" });
    expect(matchPrice({ current: 30, featuredLanded: 25, min: 20, max: 15 }).ok).toBe(false);
  });
  it("min = the seller's own, else break-even, else nothing", () => {
    expect(minOf({ min: 20, at: "" }, 18)).toEqual({ min: 20, source: "set" });
    expect(minOf({ max: 40, at: "" }, 18)).toEqual({ min: 18, source: "breakeven" });
    expect(minOf(undefined, null)).toEqual({ source: "none" });
  });
  it("validates the min/max table", () => {
    expect(checkRule({ min: "20", max: "35.5", cost: "9" })).toMatchObject({ ok: true, rule: { min: 20, max: 35.5, cost: 9 } });
    expect(checkRule({ min: 30, max: 20 })).toEqual({ ok: false, error: "Minimum is above the maximum." });
    expect(checkRule({ min: -1 }).ok).toBe(false);
    expect(checkRule({ min: "", max: "" })).toMatchObject({ ok: true, rule: {} });
  });
});

describe("price writes refuse without approval or a min", () => {
  it("needs the tap and a min", () => {
    expect(checkPriceWrite({ price: 30, current: 35, min: 25 })).toMatch(/Tap the button/);
    expect(checkPriceWrite({ approved: false, price: 30, current: 35, min: 25 })).toMatch(/Tap the button/);
    expect(checkPriceWrite({ approved: true, price: 30, current: 35 })).toBe("Set your minimum price first.");
  });
  it("refuses outside min/max, no-ops and big cuts", () => {
    expect(checkPriceWrite({ approved: true, price: 24.99, current: 35, min: 25 })).toMatch(/below your minimum/);
    expect(checkPriceWrite({ approved: true, price: 41, current: 35, min: 25, max: 40 })).toMatch(/above your maximum/);
    expect(checkPriceWrite({ approved: true, price: 35, current: 35, min: 25 })).toMatch(/already/);
    expect(checkPriceWrite({ approved: true, price: 10, current: 35, min: 5 })).toMatch(/half off/);
    expect(checkPriceWrite({ approved: true, price: 30, current: 35, min: 25, max: 40 })).toBeNull();
  });
  it("sends the shape DataDoe accepted in a dry run", () => {
    expect(priceBody("DHWJ", 14.999)).toEqual({ changes: [{ sku: "DHWJ", price: 15 }] });
  });
});

describe("fees and break-even (real fee quotes)", () => {
  const q = parseFees(feeFx, { "1950045226": 21.21, DHWJ: 15, B09CG5ZBRH: 20 });
  it("reads total and referral fees", () => {
    expect(q.get("1950045226")).toEqual({ total: 9.28, referral: 3.18, price: 21.21 });
    expect(q.get("DHWJ")).toEqual({ total: 7.78, referral: 2.25, price: 15 });
    expect(q.get("B09CG5ZBRH")).toMatchObject({ total: 9.51, referral: 3 });
  });
  it("break-even covers cost + fees at that price", () => {
    const be = breakEven(6, q.get("DHWJ")!)!; // referral 15%, FBA 5.53 → (6 + 5.53) / 0.85
    expect(be).toBe(13.57);
    expect(be - (be * 0.15 + 5.53) - 6).toBeGreaterThanOrEqual(0);
    expect(breakEven(0, q.get("DHWJ")!)).toBeNull();
  });
});

describe("aged stock (real FBA Inventory Health rows)", () => {
  const st = parseStock(stockCsv);
  it("keeps the newest snapshot per SKU and the seller id", () => {
    expect(st.sellerId).toBe(OWN);
    expect(new Set(st.rows.map((r) => r.sku)).size).toBe(st.rows.length);
    const ob = st.rows.find((r) => r.sku === "Ocean Blue Meditation Sidekick Journal")!;
    expect(ob).toMatchObject({ avail: 18, a181: 1, a271: 16, price: 29, featured: 29, ais: 2.65, storage: 3.4 });
  });
  it("lists units past 180/270/365 days with Amazon's fees, most fees first", () => {
    const a = agedPlan(st.rows);
    expect(a.items.every((i) => i.over180 > 0)).toBe(true);
    expect(a.items[0].sku).toBe("CD-WTLFT-CARDS"); // 116 units past 180 days, ~$14 surcharge + $19.54 storage
    expect(a.items[0]).toMatchObject({ over180: 116, over270: 53, over365: 0, fees: 33.83 });
    expect(a.units).toBe(a.items.reduce((t, i) => t + i.over180, 0));
    const tiny = a.items.find((i) => i.sku === "A4-V3NK-NUCB")!;
    expect(tiny.rec).toBe("Create removal order");
    expect(tiny.removeQty).toBe(2);
  });
  it("bucket math", () => {
    const a = agedPlan([S("X", { avail: 50, a91: 7, a181: 10, a271: 5, a366: 3, ais: 4, storage: 6, recRemoval: 100 }), S("Y", { a91: 4 })]);
    expect(a.items).toHaveLength(1);
    expect(a.items[0]).toMatchObject({ over180: 18, over270: 8, over365: 3, next: 7, fees: 10, removeQty: 50 }); // removal never above available
    expect(a).toMatchObject({ units: 18, fees: 10, next: 11 });
  });
  it("price drop: 10% off, never below min, null without a min or room", () => {
    expect(dropPrice(30, 20)).toEqual({ price: 27, capped: false });
    expect(dropPrice(30, 28)).toEqual({ price: 28, capped: true });
    expect(dropPrice(30, 30)).toBeNull();
    expect(dropPrice(30, undefined)).toBeNull();
  });
  it("stock running out within 5 days", () => {
    expect(stockoutSoon([S("A", { avail: 4, t30: 30 }), S("B", { avail: 10, t30: 30 }), S("C", { avail: 0, t30: 30 })])).toEqual([{ sku: "A", name: "A", daysLeft: 4, inbound: 0 }]);
  });
});

describe("removal orders", () => {
  it("ids are ≤ 10 letters/digits", () => {
    const id = removalId(1764763200000, 0.5);
    expect(id).toMatch(/^[A-Z0-9]{1,10}$/);
  });
  it("builds the dry-run-checked shape; return carries the address", () => {
    expect(removalBody({ id: "R1", sku: "A", qty: 2, disposition: "dispose" })).toEqual({ removalOrders: [{ merchantRemovalOrderId: "R1", removalDisposition: "dispose", items: [{ sku: "A", sellableQuantity: 2, unsellableQuantity: 0 }] }] });
    const r = removalBody({ id: "R1", sku: "A", qty: 2, disposition: "return", address: { name: "Sam", addressLine1: "1 Main", city: "Austin", stateOrRegion: "TX", postalCode: "78701", countryCode: "US", phone: "+1 (555) 123-4567" } });
    expect(r.removalOrders[0]).toMatchObject({ contactPhoneNumber: "+15551234567", address: { stateOrRegion: "TX", countryCode: "US" } });
  });
  it("refuses without confirmation, quantity or address", () => {
    expect(checkRemoval({ qty: 2, avail: 5, disposition: "dispose", hasAddress: false })).toMatch(/Confirm/);
    expect(checkRemoval({ confirmed: true, qty: 9, avail: 5, disposition: "dispose", hasAddress: false })).toMatch(/Only 5/);
    expect(checkRemoval({ confirmed: true, qty: 2, avail: 5, disposition: "return", hasAddress: false })).toMatch(/address/);
    expect(checkRemoval({ confirmed: true, qty: 2, avail: 5, disposition: "burn", hasAddress: true })).toMatch(/Choose/);
    expect(checkRemoval({ confirmed: true, qty: 2, avail: 5, disposition: "liquidate", hasAddress: false })).toBeNull();
  });
});

describe("sourcing ROI", () => {
  it("parses pasted lines and CSV, skips the header, caps at 50", () => {
    const p = parseSourcing("ASIN,Cost,Prep,Ship\nb0hk36nfvg, $8.50, 0.5, 0.75\nB09CG5ZBRH\t12\nnot-an-asin,3\nB0BNTYW5SF 10\nB0BNTYW5SF 11");
    expect(p.items).toEqual([{ asin: "B0HK36NFVG", cost: 8.5, prep: 0.5, ship: 0.75 }, { asin: "B09CG5ZBRH", cost: 12, prep: 0, ship: 0 }, { asin: "B0BNTYW5SF", cost: 10, prep: 0, ship: 0 }]);
    expect(p.errors).toHaveLength(1);
    const many = parseSourcing(Array.from({ length: 60 }, (_, i) => `B0${String(i).padStart(8, "0")},5`).join("\n"));
    expect(many.items).toHaveLength(50);
    expect(many.dropped).toBe(10);
    expect(parseSourcing("B000000001").errors[0]).toMatch(/buy cost/);
  });
  it("profit, margin, ROI and verdict thresholds", () => {
    const x = { asin: "B000000001", cost: 10, prep: 0.5, ship: 0.5 };
    expect(roiOf(x, 25, 9)).toMatchObject({ profit: 5, roi: 0.45, margin: 0.2, verdict: "buy" });
    expect(roiOf(x, 22, 9)).toMatchObject({ profit: 2, verdict: "thin" }); // 18% ROI
    expect(roiOf({ ...x, cost: 4, prep: 0, ship: 0 }, 9.5, 4)).toMatchObject({ profit: 1.5, verdict: "thin" }); // 38% ROI but under $3 a unit
    expect(roiOf(x, 21, 9.5)).toMatchObject({ profit: 0.5, verdict: "skip" }); // 5% ROI
    expect(roiOf(x, 18, 9)).toMatchObject({ profit: -2, verdict: "skip", why: "Loses 2.00 a unit" });
  });
  it("puts real summaries and fee quotes together", () => {
    const fees = parseFees(feeFx, { B09CG5ZBRH: 20 });
    const res = sourcingResults([{ asin: "B09CG5ZBRH", cost: 5, prep: 0, ship: 0 }, { asin: "B0HK36NFVG", cost: 5, prep: 0, ship: 0 }, { asin: "B000000404", cost: 5, prep: 0, ship: 0 }], cs, fees);
    expect(res[0]).toMatchObject({ sell: 48.14, source: "lowest", fees: 9.51, verdict: "buy" }); // no featured offer → lowest new offer, landed (38.56 + 9.58 shipping)
    expect(res[1]).toMatchObject({ sell: 19.99, source: "buybox", verdict: "skip" }); // no fee quote → never a guess
    expect(res[2]).toMatchObject({ verdict: "skip", why: "Amazon returned nothing for this ASIN" });
    const csv = sourcingCsv(res);
    expect(csv.split("\n")[0]).toMatch(/^asin,buy_cost/);
    expect(csv.split("\n")).toHaveLength(4);
  });
});

describe("morning line", () => {
  const now = new Date("2026-12-03T08:00:00Z");
  it("one line, only when there's something", () => {
    const st = {
      stock: { a: { at: "2026-12-03T06:00:00Z", rows: [S("A", { avail: 3, t30: 30 }), S("B", { avail: 4, t30: 30 }), S("C", { avail: 50, t30: 3, a181: 30, a271: 10 })] } },
      buybox: { a: { at: "2026-12-03T07:00:00Z", checked: 5, items: [{ sku: "A", asin: "", name: "", state: "lost" as const, ours: 0, ownShip: 0 }, { sku: "B", asin: "", name: "", state: "lost" as const, ours: 0, ownShip: 0 }, { sku: "D", asin: "", name: "", state: "lost" as const, ours: 0, ownShip: 0 }, { sku: "E", asin: "", name: "", state: "won" as const, ours: 100, ownShip: 0 }] } },
    };
    expect(resellerLine(st, "a", now)).toBe("3 Buy Boxes lost · 2 SKUs out in 5 days · 40 units aging into fees");
    expect(resellerLine(st, "other", now)).toBeNull();
    expect(resellerLine({ stock: { a: { at: "2026-11-20T06:00:00Z", rows: st.stock.a.rows } } }, "a", now)).toBeNull(); // stale data says nothing
  });
});

describe("undo for price changes", () => {
  it("puts the old price back with the same action type; removals have no undo", () => {
    const base = { code: "P-A", campaign: "", adGroup: "", reason: "Buy Box price match", valueMonthly: 0, undo: "" };
    expect(reversePlan({ ...base, kind: "price", target: "DHWJ", current: 21.21, proposed: 19.99 })).toEqual({ type: "AMAZON_LISTINGS_PRICING_UPDATE", details: { changes: [{ sku: "DHWJ", price: 21.21 }] }, back: "price back to 21.21" });
    expect(reversePlan({ ...base, kind: "price", target: "DHWJ" })).toBeNull();
    expect(reversePlan({ ...base, kind: "removal", target: "DHWJ", proposed: 2 })).toBeNull();
  });
});
