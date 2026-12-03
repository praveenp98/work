import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as dodoWebhook } from "../app/api/dodo/webhook/route";
import { POST as approve } from "../app/api/w/approve/route";
import { POST as products } from "../app/api/w/products/route";
import { POST as tidy } from "../app/api/w/tidy/route";
import { POST as actions } from "../app/api/w/actions/route";
import { POST as goals } from "../app/api/w/goals/route";
import { POST as hire } from "../app/api/hire/route";
import { listReferrals, resetPartnersForTests, savePartnerApplication, setPartnerStatus, listPartners } from "./partner-db";
import { PARTNER_SHARE } from "./partners";
import { checkoutUrl, planOfProduct, resellerOn } from "./payments";
import { hireUrl, upgradeUrl } from "./paywall";
import { AD_KINDS, isAdProposal, UPGRADE_ERROR, visibleProposals } from "./plan-gate";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import type { Workspace } from "./store/types";
import { grantTrial, loadFixture } from "./test-utils";
import { can, FULL_ONLY } from "./tier";
import { createWorkspace, runAnalysis } from "./workspace";

const DAY = 86_400_000;
const PRODUCTS = { DODO_PRODUCT_ID_ANNUAL: "pdt_year1", DODO_PRODUCT_ID_MONTHLY: "pdt_month1", DODO_PRODUCT_ID_RESELLER_ANNUAL: "pdt_resyr1", DODO_PRODUCT_ID_RESELLER_MONTHLY: "pdt_resmo1" };
const stubProducts = () => { for (const [k, v] of Object.entries(PRODUCTS)) vi.stubEnv(k, v); };
beforeEach(() => resetPartnersForTests());
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("checkout per tier", () => {
  it("reseller plans use the reseller products and carry metadata_tier=reseller (ref, partner, plan kept)", () => {
    stubProducts();
    const u = new URL(checkoutUrl({ plan: "reseller_annual", ref: "ws-123456", partner: "acme-ppc" })!);
    expect(u.pathname).toBe("/buy/pdt_resyr1");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ metadata_ref: "ws-123456", metadata_partner: "acme-ppc", metadata_plan: "annual", metadata_tier: "reseller" });
    const m = new URL(checkoutUrl({ plan: "reseller_monthly" })!);
    expect(m.pathname).toBe("/buy/pdt_resmo1");
    expect(m.searchParams.get("metadata_plan")).toBe("monthly");
    // Hire Rocco links are unchanged: no tier tag.
    const full = new URL(checkoutUrl({ plan: "monthly" })!);
    expect(full.pathname).toBe("/buy/pdt_month1");
    expect(full.searchParams.get("metadata_tier")).toBeNull();
  });

  it("reseller products not set: no checkout, buttons go to /reseller (opening soon), never a broken link", () => {
    vi.stubEnv("DODO_PRODUCT_ID_ANNUAL", "pdt_year1");
    expect(resellerOn()).toBe(false);
    expect(checkoutUrl({ plan: "reseller_annual" })).toBeNull();
    const ws = { id: "ws-123456", tier: "reseller" } as Workspace;
    expect(hireUrl(ws)).toMatch(/\/reseller\?soon=1$/);
    expect(hireUrl(ws, "reseller_monthly")).toMatch(/\/reseller\?soon=1$/);
    // The upgrade to Hire Rocco still works.
    expect(upgradeUrl(ws)).toMatch(/\/buy\/pdt_year1\?/);
  });

  it("hireUrl defaults to the team's own product; explicit plans win", () => {
    stubProducts();
    expect(hireUrl({ id: "ws-123456" } as Workspace)).toMatch(/\/buy\/pdt_year1\?/);
    expect(hireUrl({ id: "ws-123456", tier: "reseller" } as Workspace)).toMatch(/\/buy\/pdt_resyr1\?/);
    expect(hireUrl({ id: "ws-123456", tier: "reseller" } as Workspace, "annual")).toMatch(/\/buy\/pdt_year1\?/);
    expect(planOfProduct("pdt_resmo1")).toEqual({ tier: "reseller", plan: "monthly" });
    expect(planOfProduct("pdt_year1")).toEqual({ tier: "full", plan: "annual" });
    expect(planOfProduct("pdt_other")).toBeNull();
  });

  it("/api/hire with a reseller plan (no Google) sends the new team straight to the reseller checkout", async () => {
    stubProducts();
    vi.stubEnv("ROCCO_VAULT_KEY", "v");
    setStoreForTests(new MemoryStore());
    const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    const res = await hire(new Request("https://rocco.works/api/hire", { method: "POST", headers: { "x-rocco-tap": "1", origin: "https://rocco.works", "user-agent": ua, "x-forwarded-for": "7.7.7.7", "content-type": "application/json" }, body: JSON.stringify({ plan: "reseller_monthly" }) }));
    const d = await res.json();
    expect(d.ok).toBe(true);
    expect(d.url).toMatch(/\/buy\/pdt_resmo1\?.*metadata_tier=reseller/);
  });
});

describe("billing sets the tier from the product (fixtures/dodo-payment-reseller.json)", () => {
  async function setup() {
    const store = new MemoryStore();
    setStoreForTests(store);
    const ws = await store.createWorkspace("hash-reseller");
    await savePartnerApplication({ code: null, name: "Acme PPC", type: "agency", email: "hi@acme.example", website: "https://acme.example", share: PARTNER_SHARE, status: "pending", reach: "10 to 50", how: "To my clients by email" });
    const p = (await listPartners()).partners[0];
    await setPartnerStatus(p.id!, "approved");
    const code = (await listPartners()).partners[0].code!;
    const pay = JSON.parse(readFileSync(new URL("../fixtures/dodo-payment-reseller.json", import.meta.url), "utf8").replace("__PAID_AT__", new Date(Date.now() - 60_000).toISOString()).replace("__WORKSPACE_ID__", ws.id).replace("acme-ppc", code));
    vi.stubEnv("DODO_API_KEY", "k");
    stubProducts();
    const payments: Record<string, object> = { pay_reseller01: pay };
    const subs: Record<string, object> = { sub_reseller01: { subscription_id: "sub_reseller01", status: "active", product_id: "pdt_resmo1", metadata: pay.metadata, next_billing_date: new Date(Date.now() + 30 * DAY).toISOString() } };
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      const id = String(u).split("?")[0].split("/").pop()!;
      if (String(u).includes("/payments/") && payments[id]) return Response.json(payments[id]);
      if (String(u).includes("/subscriptions/") && subs[id]) return Response.json(subs[id]);
      return Response.json({ items: [] });
    }));
    return { store, ws, pay, payments, subs, code };
  }
  const hook = (payment_id: string) => dodoWebhook(new Request("https://x/api/dodo/webhook", { method: "POST", body: JSON.stringify({ type: "payment.succeeded", data: { payment_id } }) }));

  it("a reseller payment unlocks the team as reseller/monthly; the partner referral is the amount paid", async () => {
    const { store, ws, code } = await setup();
    expect(await (await hook("pay_reseller01")).json()).toMatchObject({ change: "paid" });
    const saved = (await store.getWorkspaceById(ws.id))!;
    expect(saved).toMatchObject({ tier: "reseller", plan: "monthly", licensed: true });
    expect(can(saved, "ads")).toBe(false);
    expect(can(saved, "restock")).toBe(true);
    const { referrals } = await listReferrals();
    expect(referrals).toHaveLength(1);
    expect(referrals[0]).toMatchObject({ partner_code: code, plan: "monthly", amount: 99 });
  });

  it("paying for Hire Rocco upgrades a reseller team to full; replaying the old reseller payment never downgrades it", async () => {
    const { store, ws, payments, subs } = await setup();
    await hook("pay_reseller01");
    payments.pay_full01 = { payment_id: "pay_full01", status: "succeeded", created_at: new Date().toISOString(), total_amount: 279000, currency: "USD", subscription_id: "sub_full01", metadata: { ref: ws.id }, product_cart: [{ product_id: "pdt_year1", quantity: 1 }], refunds: [], disputes: [] };
    subs.sub_full01 = { subscription_id: "sub_full01", status: "active", product_id: "pdt_year1", metadata: { ref: ws.id }, next_billing_date: new Date(Date.now() + 365 * DAY).toISOString() };
    await hook("pay_full01");
    expect((await store.getWorkspaceById(ws.id))!).toMatchObject({ tier: "full", plan: "annual" });
    await hook("pay_reseller01"); // replay
    expect((await store.getWorkspaceById(ws.id))!.tier).toBe("full");
  });
});

describe("gating (lib/plan-gate.ts on top of lib/tier.ts can())", () => {
  it("can(): full gets everything; reseller gets stock, price and profit features only", () => {
    const full = {} as Workspace, res = { tier: "reseller" } as Workspace;
    for (const f of FULL_ONLY) { expect(can(full, f)).toBe(true); expect(can(res, f)).toBe(false); }
    for (const f of ["restock", "buybox", "aged", "sourcing", "profit", "first_look", "daily_text"] as const) expect(can(res, f)).toBe(true);
    const ps = [{ kind: "negative" }, { kind: "ads_down" }, { kind: "bid" }] as { kind: (typeof AD_KINDS)[number] | "ads_down" }[];
    expect(visibleProposals(res, ps).map((p) => p.kind)).toEqual(["ads_down"]);
    expect(visibleProposals(full, ps)).toHaveLength(3);
    expect(isAdProposal({ kind: "harvest" })).toBe(true);
  });

  it("approve refuses ad proposals for a reseller team (402); a full team can approve them", async () => {
    const store = new MemoryStore();
    setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    await runAnalysis(store, ws, "main", loadFixture("sp-search-term-report.csv"));
    const run = (await store.listRuns(ws.id, { limit: 1 }))[0];
    const code = run.proposals.find((p) => isAdProposal(p))!.code;
    const paid = await grantTrial(store, ws.id);
    paid.tier = "reseller";
    await store.saveWorkspace(paid);
    const post = () => approve(new Request("https://rocco.works/api/w/approve", { method: "POST", body: JSON.stringify({ t: token, brand: "main", codes: [code] }) }));
    const r = await post();
    expect(r.status).toBe(402);
    expect(await r.json()).toMatchObject({ error: UPGRADE_ERROR, refused: [code] });
    paid.tier = "full";
    await store.saveWorkspace(paid);
    expect(await (await post()).json()).toMatchObject({ approved: [code] });
  });

  it("full-only routes answer 402 with the upgrade message for reseller teams", async () => {
    const store = new MemoryStore();
    setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    const paid = await grantTrial(store, ws.id);
    paid.tier = "reseller";
    await store.saveWorkspace(paid);
    const call = (fn: (r: Request) => Promise<Response>, body: object) => fn(new Request("https://rocco.works/api/w/x", { method: "POST", body: JSON.stringify({ t: token, ...body }) }));
    for (const [fn, body] of [[tidy, { op: "plan" }], [actions, { op: "list" }], [goals, { targetAcos: 0.3 }]] as const) {
      const r = await call(fn, body);
      expect(r.status).toBe(402);
      expect((await r.json()).error).toBe(UPGRADE_ERROR);
    }
  });

  it("products: product costs stay open to resellers; listing edits and A+ are refused", async () => {
    vi.stubEnv("DATADOE_API_KEY", "k");
    const store = new MemoryStore();
    setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    const paid = await grantTrial(store, ws.id);
    paid.tier = "reseller";
    paid.amazon = { accounts: [{ id: "acc1", name: "Shop", country: "US" }] } as Workspace["amazon"];
    await store.saveWorkspace(paid);
    const call = (op: string) => products(new Request("https://rocco.works/api/w/products", { method: "POST", body: JSON.stringify({ t: token, account: "acc1", op, sku: "S1", value: "x" }) }));
    for (const op of ["title", "keywords", "listing", "aplus_draft"]) expect((await call(op)).status).toBe(402);
    expect((await call("cogs")).status).not.toBe(402);
  });
});
