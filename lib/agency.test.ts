import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as dodoWebhook } from "../app/api/dodo/webhook/route";
import { POST as amazon } from "../app/api/w/amazon/route";
import { POST as hire } from "../app/api/hire/route";
import { accountLimit, slotState } from "./accounts";
import { paidQuantity } from "./billing";
import { listPartners, listReferrals, resetPartnersForTests, savePartnerApplication, setPartnerStatus } from "./partner-db";
import { PARTNER_SHARE } from "./partners";
import { agencyOn, checkoutUrl, planOfProduct } from "./payments";
import { agencyAddUrl, hireUrl } from "./paywall";
import { visibleProposals } from "./plan-gate";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import type { Workspace } from "./store/types";
import { grantTrial } from "./test-utils";
import { AGENCY, agencyBand, agencyPrice, can, cleanSeats, FULL_ONLY } from "./tier";
import { planOf } from "./track-server";
import { createWorkspace } from "./workspace";

const DAY = 86_400_000;
const AG = {
  DODO_PRODUCT_ID_AGENCY_10_ANNUAL: "pdt_ag10yr", DODO_PRODUCT_ID_AGENCY_10_MONTHLY: "pdt_ag10mo",
  DODO_PRODUCT_ID_AGENCY_25_ANNUAL: "pdt_ag25yr", DODO_PRODUCT_ID_AGENCY_25_MONTHLY: "pdt_ag25mo",
  DODO_PRODUCT_ID_AGENCY_50_ANNUAL: "pdt_ag50yr", DODO_PRODUCT_ID_AGENCY_50_MONTHLY: "pdt_ag50mo",
};
const stub = () => { for (const [k, v] of Object.entries({ ...AG, DODO_PRODUCT_ID_ANNUAL: "pdt_year1", DODO_PRODUCT_ID_MONTHLY: "pdt_month1" })) vi.stubEnv(k, v); };
beforeEach(() => resetPartnersForTests());
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("Rocco Agency price math (lib/tier.ts AGENCY)", () => {
  it("bands: 10+ $149, 25+ $119, 50+ $99 per account/month yearly; monthly = yearly-per-month × 1.2 rounded", () => {
    for (const b of AGENCY.bands) {
      expect(b.annualCents).toBe(b.perMonthYearlyCents * 12);
      expect(b.monthlyCents).toBe(Math.round((b.perMonthYearlyCents * 1.2) / 100) * 100);
    }
    expect(AGENCY.bands.map((b) => [b.annualCents, b.monthlyCents])).toEqual([[178800, 17900], [142800, 14300], [118800, 11900]]);
    expect([10, 24, 25, 49, 50, 200].map((n) => agencyBand(n).min)).toEqual([10, 10, 25, 25, 50, 50]);
  });
  it("totals per seats and billing; below 10 or junk counts as 10", () => {
    expect(agencyPrice(10, "annual")).toMatchObject({ band: 10, perAccount: 178800, total: 1788000, totalPerMonth: 149000 });
    expect(agencyPrice(30, "annual")).toMatchObject({ band: 25, total: 30 * 142800 });
    expect(agencyPrice(60, "monthly")).toMatchObject({ band: 50, perAccount: 11900, total: 60 * 11900, totalPerMonth: 60 * 11900 });
    expect([cleanSeats(3), cleanSeats("x"), cleanSeats(12.7), cleanSeats(undefined)]).toEqual([10, 10, 12, 10]);
  });
  it("can(): agency gets everything (ads, listings, images and the Reseller jobs)", () => {
    const ws = { tier: "agency" } as Workspace;
    for (const f of [...FULL_ONLY, "restock", "buybox", "aged", "sourcing", "profit"] as const) expect(can(ws, f)).toBe(true);
    expect(visibleProposals(ws, [{ kind: "negative" }, { kind: "bid" }] as { kind: "negative" | "bid" }[])).toHaveLength(2);
    expect(planOf({ tier: "agency", licensed: true })).toBe("agency");
  });
});

describe("agency checkout links (quantity = accounts)", () => {
  it("picks the band's product per tier and billing, with quantity and metadata", () => {
    stub();
    expect(agencyOn()).toBe(true);
    const cases: [number, "agency_annual" | "agency_monthly", string][] = [[10, "agency_annual", "pdt_ag10yr"], [24, "agency_monthly", "pdt_ag10mo"], [25, "agency_annual", "pdt_ag25yr"], [49, "agency_monthly", "pdt_ag25mo"], [50, "agency_annual", "pdt_ag50yr"], [200, "agency_monthly", "pdt_ag50mo"]];
    for (const [n, plan, product] of cases) {
      const u = new URL(checkoutUrl({ plan, quantity: n, ref: "ws-123456", partner: "acme-ppc" })!);
      expect(u.pathname).toBe("/api/checkout/agency"); expect(u.searchParams.get("product")).toBe(product);
      expect(Object.fromEntries(u.searchParams)).toMatchObject({ quantity: String(n), metadata_tier: "agency", metadata_seats: String(n), metadata_plan: plan === "agency_monthly" ? "monthly" : "annual", metadata_ref: "ws-123456", metadata_partner: "acme-ppc" });
    }
    // Below the minimum: 10. Other plans keep quantity=1 whatever is passed.
    expect(new URL(checkoutUrl({ plan: "agency_annual", quantity: 4 })!).searchParams.get("quantity")).toBe("10");
    expect(new URL(checkoutUrl({ plan: "annual", quantity: 7 })!).searchParams.get("quantity")).toBe("1");
    expect(planOfProduct("pdt_ag25mo")).toEqual({ tier: "agency", plan: "monthly", band: 25 });
  });
  it("products not set: no checkout link; hireUrl falls back to /agency?soon=1", () => {
    vi.stubEnv("DODO_PRODUCT_ID_ANNUAL", "pdt_year1");
    expect(agencyOn()).toBe(false);
    expect(checkoutUrl({ plan: "agency_annual", quantity: 12 })).toBeNull();
    expect(hireUrl({ id: "ws-123456", tier: "agency", seats: 12 } as Workspace)).toMatch(/\/agency\?soon=1$/);
  });
  it("an agency team rehires agency with its seats and billing; add-on links price at the new total's band", () => {
    stub();
    const ws = { id: "ws-123456", tier: "agency", seats: 22, plan: "monthly" } as Workspace;
    const re = new URL(hireUrl(ws));
    expect(re.searchParams.get("product")).toBe("pdt_ag10mo");
    expect(re.searchParams.get("quantity")).toBe("22");
    const add = new URL(agencyAddUrl(ws, 5)!); // 22 + 5 = 27 → 25+ band, quantity = the 5 added
    expect(add.searchParams.get("product")).toBe("pdt_ag25mo");
    expect(Object.fromEntries(add.searchParams)).toMatchObject({ quantity: "5", metadata_addon: "1", metadata_tier: "agency" });
  });
  it("/api/hire with an agency plan sends a new team to checkout with its accounts", async () => {
    stub();
    vi.stubEnv("ROCCO_VAULT_KEY", "v");
    setStoreForTests(new MemoryStore());
    const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    const res = await hire(new Request("https://rocco.works/api/hire", { method: "POST", headers: { "x-rocco-tap": "1", origin: "https://rocco.works", "user-agent": ua, "x-forwarded-for": "7.7.7.8", "content-type": "application/json" }, body: JSON.stringify({ plan: "agency_annual", seats: 60 }) }));
    const d = await res.json();
    expect(d.url).toMatch(/\/api\/checkout\/agency\?product=pdt_ag50yr&quantity=60&.*metadata_tier=agency/);
  });
});

describe("billing: an agency payment sets tier + seats (fixtures/dodo-payment-agency.json)", () => {
  async function setup() {
    const store = new MemoryStore();
    setStoreForTests(store);
    const ws = await store.createWorkspace("hash-agency");
    await savePartnerApplication({ code: null, name: "Acme PPC", type: "agency", email: "hi@acme.example", website: "https://acme.example", share: PARTNER_SHARE, status: "pending", reach: "10 to 50", how: "To my clients by email" });
    const p = (await listPartners()).partners[0];
    await setPartnerStatus(p.id!, "approved");
    const code = (await listPartners()).partners[0].code!;
    const pay = JSON.parse(readFileSync(new URL("../fixtures/dodo-payment-agency.json", import.meta.url), "utf8").replace("__PAID_AT__", new Date(Date.now() - 60_000).toISOString()).replace("__WORKSPACE_ID__", ws.id).replace("acme-ppc", code));
    vi.stubEnv("DODO_API_KEY", "k");
    vi.stubEnv("POSTHOG_KEY", "phc_test");
    stub();
    const payments: Record<string, object> = { pay_agency01: pay };
    const subs: Record<string, object> = { sub_agency01: { subscription_id: "sub_agency01", status: "active", product_id: "pdt_ag25yr", quantity: 30, metadata: pay.metadata, next_billing_date: new Date(Date.now() + 365 * DAY).toISOString() } };
    const events: { event: string; properties: Record<string, unknown> }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => {
      if (String(u).includes("/capture/")) { events.push(JSON.parse(String(init?.body))); return Response.json({}); }
      const id = String(u).split("?")[0].split("/").pop()!;
      if (String(u).includes("/payments/") && payments[id]) return Response.json(payments[id]);
      if (String(u).includes("/subscriptions/") && subs[id]) return Response.json(subs[id]);
      return Response.json({ items: [] });
    }));
    return { store, ws, pay, payments, subs, code, events };
  }
  const hook = (data: object) => dodoWebhook(new Request("https://x/api/dodo/webhook", { method: "POST", body: JSON.stringify({ type: "payment.succeeded", data }) }));

  it("30 accounts on the 25+ yearly product: tier agency, seats 30, annual; referral = amount paid; purchase_completed plan=agency seats=30", async () => {
    const { store, ws, code, events } = await setup();
    expect(await (await hook({ payment_id: "pay_agency01" })).json()).toMatchObject({ change: "paid" });
    const saved = (await store.getWorkspaceById(ws.id))!;
    expect(saved).toMatchObject({ tier: "agency", seats: 30, plan: "annual", licensed: true, subscriptionId: "sub_agency01" });
    expect(accountLimit(saved)).toBe(30);
    expect(can(saved, "ads")).toBe(true);
    const { referrals } = await listReferrals();
    expect(referrals[0]).toMatchObject({ partner_code: code, plan: "annual", amount: 42840 });
    expect(events.find((e) => e.event === "purchase_completed")?.properties).toMatchObject({ plan: "agency", seats: 30, billing: "annual", tier: "agency" });
  });

  it("an add-on adds its seats; refunding the add-on removes only those seats, never the team's access", async () => {
    const { store, ws, payments, subs } = await setup();
    await hook({ payment_id: "pay_agency01" });
    payments.pay_add01 = { payment_id: "pay_add01", status: "succeeded", created_at: new Date().toISOString(), total_amount: 5 * 142800, currency: "USD", subscription_id: "sub_add01", metadata: { ref: ws.id, tier: "agency", addon: "1" }, product_cart: [{ product_id: "pdt_ag25yr", quantity: 5 }], refunds: [], disputes: [] };
    subs.sub_add01 = { subscription_id: "sub_add01", status: "active", product_id: "pdt_ag25yr", quantity: 5, metadata: { ref: ws.id, addon: "1" }, next_billing_date: new Date(Date.now() + 365 * DAY).toISOString() };
    await hook({ payment_id: "pay_add01" });
    let saved = (await store.getWorkspaceById(ws.id))!;
    expect(saved).toMatchObject({ seats: 35, subscriptionId: "sub_agency01" });
    payments.pay_add01 = { ...payments.pay_add01, refunds: [{ status: "succeeded" }] };
    expect(await (await hook({ payment_id: "pay_add01" })).json()).toMatchObject({ change: null });
    saved = (await store.getWorkspaceById(ws.id))!;
    expect(saved.seats).toBe(30);
    expect(new Date(saved.paidUntil!).getTime()).toBeGreaterThan(Date.now() + 300 * DAY);
  });

  it("a Hire Rocco payment never downgrades a running agency plan", async () => {
    const { store, ws, payments, subs } = await setup();
    await hook({ payment_id: "pay_agency01" });
    payments.pay_full01 = { payment_id: "pay_full01", status: "succeeded", created_at: new Date().toISOString(), total_amount: 27900, currency: "USD", subscription_id: "sub_full01", metadata: { ref: ws.id }, product_cart: [{ product_id: "pdt_month1", quantity: 1 }], refunds: [], disputes: [] };
    subs.sub_full01 = { subscription_id: "sub_full01", status: "active", product_id: "pdt_month1", metadata: { ref: ws.id } };
    await hook({ payment_id: "pay_full01" });
    expect((await store.getWorkspaceById(ws.id))!).toMatchObject({ tier: "agency", seats: 30 });
  });

  it("paidQuantity: subscription quantity, else the cart line, at least 1", () => {
    expect(paidQuantity({ quantity: 12 }, null)).toBe(12);
    expect(paidQuantity(null, { product_cart: [{ product_id: "a", quantity: 1 }, { product_id: "b", quantity: 40 }] }, "b")).toBe(40);
    expect(paidQuantity(null, { product_cart: [] })).toBe(1);
  });
});

describe("account limit for agency teams", () => {
  const acc = (i: number) => ({ id: `acc${i}`, name: `Client ${i}`, country: "US", connectedAt: "2026-11-01T00:00:00Z", ads: true });
  it("limit = seats paid for (not 3 + extras); lapsed agency subscriptions stop counting", () => {
    const now = new Date("2026-12-03T00:00:00Z");
    const base = { id: "w", createdAt: "", licensed: true, brands: {} } as Workspace;
    expect(slotState({ ...base, amazon: { accounts: [acc(1), acc(2), acc(3)] } }, now)).toMatchObject({ limit: 3, canAdd: false });
    const ag = { ...base, tier: "agency", seats: 12, agencySubs: [{ subscriptionId: "s1", seats: 10, until: "2027-12-01T00:00:00Z" }, { subscriptionId: "s2", seats: 2, until: "2026-12-01T00:00:00Z" }], amazon: { accounts: Array.from({ length: 9 }, (_, i) => acc(i)) } } as Workspace;
    expect(slotState(ag, now)).toMatchObject({ used: 9, limit: 10, canAdd: true });
    expect(slotState({ ...ag, amazon: { accounts: Array.from({ length: 10 }, (_, i) => acc(i)) } }, now)).toMatchObject({ limit: 10, canAdd: false });
  });

  it("connect route: a full agency team gets 402 with a link to add more accounts", async () => {
    stub();
    vi.stubEnv("DATADOE_API_KEY", "k");
    const store = new MemoryStore();
    setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    const paid = await grantTrial(store, ws.id);
    Object.assign(paid, { tier: "agency", seats: 10, plan: "annual", agencySubs: [{ subscriptionId: "s1", seats: 10, until: new Date(Date.now() + 300 * DAY).toISOString() }], amazon: { accounts: Array.from({ length: 10 }, (_, i) => acc(i)) } });
    await store.saveWorkspace(paid);
    const r = await amazon(new Request("https://rocco.works/api/w/amazon", { method: "POST", body: JSON.stringify({ t: token }) }));
    expect(r.status).toBe(402);
    const d = await r.json();
    expect(d).toMatchObject({ limit: true, slots: { used: 10, limit: 10 } });
    expect(d.error).toMatch(/All 10 of your Rocco Agency accounts are in use/);
    expect(new URL(d.extraUrl).searchParams.get("product")).toBe("pdt_ag10yr"); // 10 + 5 = 15 → 10+ band
    expect(new URL(d.extraUrl).searchParams.get("quantity")).toBe("5");
  });
});

import { createCheckoutSession } from "./payments";
describe("agency checkout session (exact quantity)", () => {
  it("creates a Dodo session with product_cart quantity + metadata, only for our products", async () => {
    stub();
    process.env.DODO_API_KEY = "k";
    const f = vi.fn(async () => new Response(JSON.stringify({ checkout_url: "https://checkout.dodopayments.com/session/cks_1" }), { status: 200 }));
    vi.stubGlobal("fetch", f);
    const url = await createCheckoutSession({ product: "pdt_ag10mo", quantity: 12, email: "a@b.co", returnUrl: "https://rocco.works/welcome", metadata: { ref: "ws-1", tier: "agency", seats: "12" } });
    expect(url).toBe("https://checkout.dodopayments.com/session/cks_1");
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body).toMatchObject({ product_cart: [{ product_id: "pdt_ag10mo", quantity: 12 }], metadata: { ref: "ws-1", tier: "agency", seats: "12" }, customer: { email: "a@b.co" } });
    expect(await createCheckoutSession({ product: "pdt_not_ours", quantity: 1, returnUrl: "https://rocco.works", metadata: {} })).toBeNull();
    vi.unstubAllGlobals();
    delete process.env.DODO_API_KEY;
  });
});
