import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasAccess } from "./access";
import { syncBilling } from "./billing";
import { countSales, ourProducts, planOfProduct, tacticsOn, tacticsUrl } from "./payments";
import { TACTICS_PRICE } from "./pricing";
import type { Store, Workspace } from "./store/types";
import { hasLibrary } from "./tactics";

const DAY = 86_400_000, now = new Date("2027-01-10T12:00:00Z");
let ws: Workspace, sub: Record<string, unknown>, pay: Record<string, unknown>;
const store = { getWorkspaceById: async () => ws, saveWorkspace: async (w: Workspace) => { ws = w; } } as unknown as Store;
const sync = (at = now) => syncBilling(store, { data: { subscription_id: "sub_123456", payment_id: "pay_123456" } }, at);

beforeEach(() => {
  vi.stubEnv("DODO_API_KEY", "k"); vi.stubEnv("DODO_PRODUCT_ID_ANNUAL", "pdt_hire");
  vi.stubEnv("DODO_PRODUCT_ID_TACTICS_ANNUAL", "pdt_tacticsY"); vi.stubEnv("DODO_PRODUCT_ID_TACTICS_MONTHLY", "pdt_tacticsM");
  ws = { id: "team-123456", createdAt: now.toISOString(), brands: {} } as unknown as Workspace;
  sub = { subscription_id: "sub_123456", status: "active", product_id: "pdt_tacticsM", metadata: { ref: "team-123456" } };
  pay = { payment_id: "pay_123456", subscription_id: "sub_123456", status: "succeeded", created_at: now.toISOString(), total_amount: 2900, currency: "USD", product_cart: [{ product_id: "pdt_tacticsM" }], metadata: { ref: "team-123456", kind: "tactics" }, customer: { customer_id: "c1" } };
  vi.stubGlobal("fetch", vi.fn(async (u: string) => Response.json(String(u).includes("/subscriptions/") ? sub : String(u).includes("/payments/") ? pay : { items: [pay] })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("tactics library checkout", () => {
  it("costs what was approved and links to Dodo with the team on it", () => {
    expect([TACTICS_PRICE.annual, TACTICS_PRICE.monthly]).toEqual(["$290", "$29"]);
    const u = new URL(tacticsUrl({ ref: "team-123456", plan: "annual", partner: "abc" })!);
    expect(u.pathname).toBe("/buy/pdt_tacticsY");
    expect(u.searchParams.get("metadata_ref")).toBe("team-123456");
    expect(u.searchParams.get("redirect_url")).toMatch(/\/tactics\/welcome$/);
    vi.stubEnv("DODO_PRODUCT_ID_TACTICS_MONTHLY", "");
    expect(tacticsOn()).toBe(false);
    expect(tacticsUrl({ ref: "x", plan: "monthly" })).toBeNull();
  });
  it("is never a Rocco plan or a hire", async () => {
    expect(ourProducts()).not.toContain("pdt_tacticsY");
    expect(planOfProduct("pdt_tacticsY")).toBeNull();
    expect(await countSales()).toBe(0);
  });
  it("a monthly payment opens the library for about a month and gives no Rocco access", async () => {
    expect((await sync()).change).toBeNull();
    expect(hasLibrary(ws, now)).toBe(true);
    expect(hasAccess(ws, now)).toBe(false);
    expect(hasLibrary(ws, new Date(now.getTime() + 33 * DAY))).toBe(false);
  });
  it("a yearly payment covers the year; replaying it can't stretch it", async () => {
    sub.product_id = "pdt_tacticsY"; pay.product_cart = [{ product_id: "pdt_tacticsY" }];
    await sync(); const until = ws.tactics![0].until;
    expect(hasLibrary(ws, new Date(now.getTime() + 360 * DAY))).toBe(true);
    await sync(new Date(now.getTime() + 100 * DAY));
    expect(ws.tactics).toHaveLength(1);
    expect(ws.tactics![0].until).toBe(until);
  });
  it("refunds, disputes and failed renewals close it; cancelling keeps what was paid for", async () => {
    await sync(); sub.status = "cancelled"; await sync();
    expect(hasLibrary(ws, now)).toBe(true);
    pay.refunds = [{ status: "succeeded" }]; await sync();
    expect(hasLibrary(ws, now)).toBe(false);
    delete pay.refunds; sub.status = "active"; await sync(); expect(hasLibrary(ws, now)).toBe(true);
    pay.disputes = [{ dispute_status: "dispute_opened" }]; await sync(); expect(hasLibrary(ws, now)).toBe(false);
    delete pay.disputes; await sync(); sub.status = "on_hold"; await sync(); expect(hasLibrary(ws, now)).toBe(false);
  });
  it("leaves a running Rocco plan alone, also on refund", async () => {
    const paidUntil = new Date(now.getTime() + 50 * DAY).toISOString();
    Object.assign(ws, { licensed: true, paidUntil, tier: "listings", plan: "annual", subscriptionId: "sub_hire" });
    await sync(); pay.refunds = [{ status: "succeeded" }]; await sync();
    expect(ws).toMatchObject({ licensed: true, paidUntil, tier: "listings", plan: "annual", subscriptionId: "sub_hire" });
  });
  it("an unconfirmed payment opens nothing", async () => { pay.status = "processing"; await sync(); expect(hasLibrary(ws, now)).toBe(false); });
});
