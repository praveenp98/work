import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./store/memory";
import { setStoreForTests } from "./store";
import type { Workspace } from "./store/types";
import type { Proposal } from "./rules/types";
import { healthOf, newAlerts } from "./account-health";
import { deductions, poView, readiness } from "./vendor";
import { brandDefense } from "./brand-defense";
import { blocking, complianceIssues, listingText } from "./listing-compliance";
import { boxCause, type BuyBoxItem } from "./reseller";
import { respectStockAndBox } from "./ad-holds";
import { checkHealth, loadExtra, PULLS, type rowsFor } from "./extra-data";
import { gate } from "./amazon/gateway";
import { withAmazon } from "./amazon/guard";
import { resetStopCache } from "./amazon/stops";
import { itemsFor } from "./dash-nav";

describe("account health", () => {
  it("flags IP complaints, a high ODR and a low rating, critical first; healthy rows give nothing", () => {
    const v = healthOf([
      { date: "2026-12-01", seller_account_health_rating_6m_score: 300, seller_order_defect_rate_fba_60d_value: 0.001 },
      { date: "2026-12-06", seller_account_status: "NORMAL", seller_account_health_rating_6m_score: 180, seller_account_health_rating_6m_status: "At Risk", seller_order_defect_rate_fba_60d_value: "1.4", seller_received_intellectual_property_complaints_6m_count: 2, seller_late_shipping_rate_30d_value: 0.05 },
    ]);
    expect(v.at).toBe("2026-12-06");
    expect(v.alerts.map((a) => a.id)).toEqual(expect.arrayContaining(["ahr", "ip", "odr", "late"]));
    expect(v.alerts[0].level).toBe("critical");
    expect(v.alerts.find((a) => a.id === "odr")?.text).toContain("1.4%");
    expect(healthOf([{ date: "2026-12-06", seller_account_status: "NORMAL", seller_account_health_rating_6m_score: 900 }]).alerts).toEqual([]);
  });
  it("only new alerts are texted", () => {
    const a = healthOf([{ date: "d", seller_received_intellectual_property_complaints_6m_count: 1 }]).alerts;
    const b = healthOf([{ date: "d", seller_received_intellectual_property_complaints_6m_count: 2, seller_listing_policy_violations_6m_count: 1 }]).alerts;
    expect(newAlerts(a, a)).toEqual([]);
    expect(newAlerts(a, b).map((x) => x.id).sort()).toEqual(["ip", "listing_policy"]);
  });
});

describe("vendor", () => {
  const po = [
    { purchase_order_number: "P1", purchase_order_status: "CLOSED", asin: "A1", ordered_quantity: 100, accepted_quantity: 80, received_quantity: 70, net_cost_amount: 5 },
    { purchase_order_number: "P2", purchase_order_status: "OPEN", asin: "A2", ordered_quantity: 50, accepted_quantity: 50, received_quantity: 0, net_cost_amount: 2 },
  ];
  it("PO view: confirmation and fill rates, shortages valued", () => {
    const v = poView(po);
    expect(v.open).toBe(1); expect(v.closed).toBe(1);
    expect(v.confirmRate).toBeCloseTo(130 / 150);
    expect(v.fillRate).toBeCloseTo(70 / 80);
    expect(v.shortages).toEqual([{ po: "P1", asin: "A1", accepted: 80, received: 70, value: 50 }]);
  });
  it("deductions with a dispute suggestion; payments aren't deductions", () => {
    const d = deductions([
      { invoice_number: "I1", invoice_type: "Debit", description: "Shortage claim", invoice_amount: -120 },
      { invoice_number: "I2", invoice_type: "Invoice", description: "Payment", invoice_amount: 900 },
      { invoice_number: "I3", invoice_type: "", description: "Co-op MDF", invoice_amount: -40 },
    ]);
    expect(d.items.map((x) => x.invoice)).toEqual(["I1", "I3"]);
    expect(d.total).toBe(-160);
    expect(d.items[0].suggestion).toMatch(/proof of delivery/);
    expect(d.items[1].suggestion).toMatch(/Co-op/);
  });
  it("retail readiness lists what's missing", () => {
    const full = { child_asin: "OK", item_name: "x".repeat(60), product_description: "y".repeat(120), generic_keyword: "k", main_image_url: "u", listing_is_buyable: "true", listing_is_discoverable: true, ...Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`bullet_point_${i}`, "a good bullet point"])) };
    const r = readiness([full, { child_asin: "BAD", item_name: "short", listing_is_suppressed: "true" }]);
    expect(r.ready).toBe(1);
    expect(r.items[0].asin).toBe("BAD");
    expect(r.items[0].missing).toEqual(expect.arrayContaining(["suppressed", "not buyable", "0/5 bullet points", "title under 40 characters"]));
  });
});

describe("brand defense", () => {
  it("finds rival ASINs on brand searches and ignores our own and unbranded terms", () => {
    const rows = [
      { date: "2026-11-29", search_term: "habit nest planner", clicked_asin: "OWN1", click_share: 0.4, conversion_share: 0.5 },
      { date: "2026-11-29", search_term: "habit nest planner", clicked_asin: "RIVAL", clicked_item_name: "Other planner", click_share: 0.3, conversion_share: 0.3 },
      { date: "2026-11-29", search_term: "daily planner", clicked_asin: "RIVAL", click_share: 0.5, conversion_share: 0.5 },
      { date: "2026-11-22", search_term: "habit nest journal", clicked_asin: "RIVAL", click_share: 0.9, conversion_share: 0.9 },
    ];
    const d = brandDefense(rows, new Set(["OWN1"]), ["Habit Nest"]);
    expect(d.rows.map((r) => r.term)).toEqual(["habit nest planner"]);
    expect(d.rows[0].ownConv).toBeCloseTo(0.5);
    expect(d.rows[0].rivals[0].asin).toBe("RIVAL");
    expect(d.rows[0].action).toMatch(/branded exact/);
    expect(brandDefense(rows, new Set(), []).rows).toEqual([]);
  });
});

describe("listing compliance", () => {
  it("blocks disease, pesticide, FDA and contact claims; warns on green claims; passes clean text", () => {
    const bad = complianceIssues("Cures anxiety fast. Antibacterial. FDA approved. Visit www.shop.com");
    expect(blocking(bad).map((i) => i.rule)).toEqual(expect.arrayContaining(["disease_claim", "pesticide_claim", "fda_approved", "contact"]));
    expect(complianceIssues("Eco-friendly bamboo").map((i) => i.level)).toEqual(["warn"]);
    expect(blocking(complianceIssues("Undated weekly planner with 52 pages and a hard cover"))).toEqual([]);
    expect(listingText({ changes: [{ sku: "SKU-1", title: "Planner", bullets: ["Treats insomnia"] }] })).toContain("Treats insomnia");
  });
});

describe("Buy Box cause", () => {
  const base: Pick<BuyBoxItem, "state" | "ours" | "price" | "ownShip" | "ownFba" | "ownSeen" | "winner" | "amazonSells"> = { state: "lost", ours: 0, price: 20, ownShip: 0, ownFba: true, ownSeen: true, winner: { sellerId: "S2", listing: 18, ship: 0, landed: 18, fba: true } };
  it("says price when we're above, not price when we're not, and names FBA, Amazon and a missing offer", () => {
    expect(boxCause(base)).toMatch(/Price: you're 2.00 above/);
    expect(boxCause({ ...base, price: 17 })).toMatch(/Not price/);
    expect(boxCause({ ...base, ownFba: false })).toMatch(/FBA/);
    expect(boxCause({ ...base, winner: { ...base.winner!, sellerId: "ATVPDKIKX0DER" } })).toMatch(/Amazon itself/);
    expect(boxCause({ ...base, ownSeen: false })).toMatch(/isn't among/);
    expect(boxCause({ ...base, state: "won" })).toBeUndefined();
  });
});

const P = (o: Partial<Proposal>): Proposal => ({ code: "X", kind: "bid", target: "t", reason: "r", value: 10, current: 1, proposed: 1.2, ids: { adGroupId: "AG1" }, ...o } as Proposal);

describe("ad holds: stock and Buy Box", () => {
  const ws = (o: { avail?: number; ours?: number; state?: BuyBoxItem["state"] } = {}): Pick<Workspace, "amazon" | "reseller"> => ({
    amazon: { accounts: [{ id: "A", name: "A", country: "US", connectedAt: "x" }], adGroups: { A: { at: "x", map: { AG1: ["B01"] } } } },
    reseller: {
      stock: { A: { at: "x", rows: [{ sku: "s", asin: "B01", name: "n", avail: o.avail ?? 300, t30: 300, inbound: 0, a91: 0, a181: 0, a271: 0, a366: 0, ais: 0, storage: 0 }] } },
      buybox: { A: { at: "x", checked: 1, items: [{ sku: "s", asin: "B01", name: "n", state: o.state ?? "won", ours: o.ours ?? 90, ownShip: 0 }] } },
    },
  });
  it("holds a raise on a product running out; cuts and unmapped ad groups go ahead", () => {
    const r = respectStockAndBox(ws({ avail: 50 }), "A", [P({ code: "R" }), P({ code: "C", proposed: 0.8 }), P({ code: "U", ids: { adGroupId: "OTHER" } })]);
    expect(r.held.map((h) => h.p.code)).toEqual(["R"]);
    expect(r.held[0].why).toMatch(/runs out in 5 days/);
    expect(respectStockAndBox(ws({ avail: 50 }), "A", [P({})], { stockDays: 3 }).held).toEqual([]);
  });
  it("reseller mode: raises only where we hold the Buy Box over half the time", () => {
    expect(respectStockAndBox(ws({ ours: 30, state: "shared" }), "A", [P({})], { mode: "reseller" }).held[0].why).toMatch(/only 30%/);
    expect(respectStockAndBox(ws({ ours: 80 }), "A", [P({})], { mode: "reseller" }).held).toEqual([]);
    expect(respectStockAndBox(ws({ ours: 30, state: "shared" }), "A", [P({})], { mode: "brand" }).held).toEqual([]);
  });
  it("another account's Buy Box and stock don't count (isolation)", () => {
    const w = ws({ avail: 1 });
    w.amazon!.adGroups!.B = { at: "x", map: { AG1: ["B01"] } };
    w.amazon!.accounts.push({ id: "B", name: "B", country: "US", connectedAt: "x" });
    expect(respectStockAndBox(w, "B", [P({})], { mode: "reseller" }).held[0].why).toMatch(/hasn't been checked/);
  });
});

describe("gateway: compliance and price limits", () => {
  let store: MemoryStore, w: Workspace;
  beforeEach(async () => {
    resetStopCache();
    store = new MemoryStore(); setStoreForTests(store);
    w = await store.createWorkspace("p5");
    w.amazon = { accounts: [{ id: "A", name: "A", country: "US", connectedAt: "x" }, { id: "B", name: "B", country: "US", connectedAt: "x" }] };
    w.reseller = { rules: { A: { S1: { min: 10, max: 30, at: "x" } } }, repricer: { B: true } };
    await store.saveWorkspace(w);
  });
  const person = { by: "person", who: "me" } as const;
  const run = (approval: Parameters<typeof withAmazon>[2], acct: string, type: string, details: Record<string, unknown>) => withAmazon(store, w, approval, () => gate(acct, type, details, {}));

  it("refuses a listing with a banned claim even with a person's approval; clean text passes", async () => {
    expect((await run(person, "A", "AMAZON_LISTINGS_UPDATE", { changes: [{ sku: "S1", title: "Planner that cures anxiety" }] }))?.error).toMatch(/Compliance check/);
    expect(await run(person, "A", "AMAZON_LISTINGS_UPDATE", { changes: [{ sku: "S1", title: "Undated weekly planner, 52 pages" }] })).toBeNull();
  });
  it("prices stay inside min/max; a rule can't price a SKU with no minimum; a repricer account is left alone", async () => {
    expect((await run(person, "A", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 9 }] }))?.error).toMatch(/below your minimum/);
    expect((await run(person, "A", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 31 }] }))?.error).toMatch(/above your maximum/);
    expect(await run(person, "A", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 15 }] })).toBeNull();
    expect((await run({ by: "rule", ruleId: "r", rule: "x" }, "A", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S2", price: 15 }] }))?.error).toMatch(/No minimum/);
    expect((await run(person, "B", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 15 }] }))?.error).toMatch(/repricer/);
    expect(await run({ by: "undo", who: "me" }, "B", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 15 }] })).toBeNull();
  });
  it("A's price limits don't apply to B and a read-only context can't write", async () => {
    w.reseller = { rules: { A: { S1: { min: 10, at: "x" } } } };
    expect(await run(person, "B", "AMAZON_LISTINGS_PRICING_UPDATE", { changes: [{ sku: "S1", price: 5 }] })).toBeNull();
    expect((await run({ by: "system", why: "read" }, "A", "AMAZON_ADS_KEYWORDS_UPDATE", { keywords: [] }))?.error).toMatch(/No approval/);
  });
});

describe("extra data loader", () => {
  let store: MemoryStore, w: Workspace;
  beforeEach(async () => {
    resetStopCache();
    store = new MemoryStore(); setStoreForTests(store);
    w = await store.createWorkspace("x5");
    w.amazon = { accounts: [{ id: "A", name: "Habit Nest", country: "US", connectedAt: "x" }, { id: "B", name: "Other", country: "US", connectedAt: "x" }] };
    await store.saveWorkspace(w);
  });
  afterEach(() => vi.restoreAllMocks());

  it("caches a day per account, refuses accounts not on the team, and texts only new critical alerts", async () => {
    let calls = 0; let ip = 1;
    const fetchRows: typeof rowsFor = async (acct, p) => { calls++; expect(acct).toBe("A"); expect(p.table).toBe(PULLS.health.table); return { rows: [{ date: "d", seller_received_intellectual_property_complaints_6m_count: ip }] }; };
    await loadExtra(store, w, "A", "health", { fetchRows });
    await loadExtra(store, w, "A", "health", { fetchRows });
    expect(calls).toBe(1);
    expect(await loadExtra(store, w, "Z", "health", { fetchRows })).toEqual({ error: "That account isn't connected to this team." });
    expect((await store.getWorkspaceById(w.id))?.extra?.B).toBeUndefined();
    const texts: string[] = [];
    const notify = async (_: Workspace, l: string[]) => { texts.push(...l); return 1; };
    const fresh = (await store.getWorkspaceById(w.id))!;
    expect(await checkHealth(store, fresh, "A", { fetchRows, notify })).toBe(0); // same alert as before
    ip = 2;
    expect(await checkHealth(store, (await store.getWorkspaceById(w.id))!, "A", { fetchRows, notify })).toBe(1);
    expect(texts[0]).toMatch(/Habit Nest: account health/);
  });
  it("vendor: a missing table is reported, the others still load", async () => {
    const fetchRows: typeof rowsFor = async (_a, p) => (p.table === PULLS.remit.table ? { error: "Payments aren't in DataDoe yet." } : { rows: p.table === PULLS.poStatus.table ? [{ purchase_order_number: "P1", purchase_order_status: "OPEN", ordered_quantity: 10, accepted_quantity: 10 }] : [] });
    const r = await loadExtra(store, w, "A", "vendor", { fetchRows });
    expect(r && "data" in r && r.data && "po" in r.data ? r.data.po?.open : -1).toBe(1);
    expect(r && "data" in r && r.data && "missing" in r.data ? r.data.missing : []).toEqual(["Payments aren't in DataDoe yet."]);
  });
});

describe("menu", () => {
  it("vendor teams get the Vendor page", () => expect(itemsFor("full", false, true).some((i) => i.path === "/vendor")).toBe(true));
});
