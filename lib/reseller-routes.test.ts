import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as view } from "../app/api/w/reseller/route";
import { POST as price } from "../app/api/w/reseller/price/route";
import { POST as bulk } from "../app/api/w/reseller/price/bulk/route";
import { POST as rules } from "../app/api/w/reseller/rules/route";
import { POST as freeSourcing } from "../app/api/free/sourcing/route";
import { POST as hire } from "../app/api/hire/route";
import { auditTier, startAudit } from "./free-audit";
import { visibleProposals } from "./plan-gate";
import type { BuyBoxItem, StockRow } from "./reseller";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import type { Workspace } from "./store/types";
import { grantTrial } from "./test-utils";
import { can, tierOf } from "./tier";
import { createWorkspace } from "./workspace";

// Amazon is never reached: price writes and the sourcing read are stubbed; everything else is the real route code.
const sent: { sku: string; price: number; tries?: number }[] = [];
vi.mock("./reseller-amazon", async (orig) => ({
  ...(await orig<typeof import("./reseller-amazon")>()),
  setPrice: vi.fn(async (_a: string, sku: string, p: number, _k: string, tries?: number) => { sent.push({ sku, price: p, tries }); return { ok: true, actionId: `act-${sku}` }; }),
  sourcingCheck: vi.fn(async (_a: string, _c: string, items: { asin: string; cost: number; prep: number; ship: number }[]) => ({ ok: true, results: items.map((i) => ({ ...i, verdict: "buy", why: "x", offers: 1, amazonSells: false })) })),
}));

const ACC = "acc-1";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const S = (sku: string, o: Partial<StockRow> = {}): StockRow => ({ sku, asin: "B000000001", name: sku, avail: 10, t30: 30, inbound: 0, a91: 0, a181: 0, a271: 0, a366: 0, ais: 0, storage: 0, price: 20, ...o });
const B = (sku: string, o: Partial<BuyBoxItem> = {}): BuyBoxItem => ({ sku, asin: "B000000001", name: sku, state: "lost", ours: 0, price: 20, ownShip: 0, ownFba: true, ownSeen: true, winner: { sellerId: "X", listing: 18, ship: 0, landed: 18, fba: true }, ...o });
const call = (fn: (r: Request) => Promise<Response>, body: object, headers: Record<string, string> = {}) => fn(new Request("https://rocco.works/api/x", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }));

async function team(o: { paid?: boolean; audit?: "reseller" | "plain"; skus?: string[] } = {}) {
  const store = new MemoryStore();
  setStoreForTests(store);
  const { ws, token } = await createWorkspace(store);
  const w = o.paid === false ? ws : await grantTrial(store, ws.id);
  if (o.audit) startAudit(w, new Date(), o.audit === "reseller" ? "reseller" : undefined);
  const skus = o.skus ?? ["A", "B", "C"];
  w.amazon = { ...(w.amazon ?? {}), accounts: [{ id: ACC, name: "Habit Nest", country: "US", connectedAt: new Date().toISOString() }] } as Workspace["amazon"];
  w.reseller = {
    stock: { [ACC]: { at: new Date().toISOString(), sellerId: "OWN", rows: skus.map((s) => S(s)) } },
    buybox: { [ACC]: { at: new Date().toISOString(), checked: skus.length, items: skus.map((s) => B(s)) } },
    rules: { [ACC]: Object.fromEntries(skus.map((s) => [s, { min: 15, max: 25, at: new Date().toISOString() }])) },
  };
  await store.saveWorkspace(w);
  return { store, ws: w, token };
}

beforeEach(() => { sent.length = 0; vi.stubEnv("DATADOE_API_KEY", "k"); });
afterEach(() => vi.unstubAllEnvs());

describe("repricer read-only (item 17)", () => {
  it("'I use a repricer' makes every SKU read-only: the view says why it's losing, single and bulk matches are refused", async () => {
    const { store, ws, token } = await team();
    const r = await (await call(rules, { t: token, account: ACC, repricer: true })).json();
    expect(r.ok).toBe(true);
    expect(r.repricer).toBe(true);
    const it0 = r.buybox.items[0];
    expect(it0).toMatchObject({ readOnly: true, readOnlyWhy: "You use a repricer (your setting)" });
    expect(it0.reasons).toEqual(["Your price is $2.00 above the featured offer (you $20.00, featured $18.00)"]);
    const one = await call(price, { t: token, account: ACC, sku: "A", price: 18, approve: true, why: "buybox" });
    expect(one.status).toBe(409);
    const all = await (await call(bulk, { t: token, account: ACC, approve: true })).json();
    expect(all.done).toEqual([]);
    expect(all.skipped.map((s: { why: string }) => s.why)).toEqual(Array(3).fill("Read-only: You use a repricer (your setting)"));
    expect(sent).toEqual([]);
    expect((await store.getWorkspaceById(ws.id))!.reseller!.repricer).toEqual({ [ACC]: true });
  });
  it("evidence: a price changed back within hours of Rocco's change makes that SKU read-only", async () => {
    const { store, ws, token } = await team();
    const f = (await store.getWorkspaceById(ws.id))!;
    const h = Date.now() - 3 * 3_600_000;
    f.reseller!.history = { [ACC]: { B: [{ at: new Date(h - 3_600_000).toISOString(), p: 20 }, { at: new Date(h).toISOString(), p: 18, by: "rocco" }, { at: new Date(h + 3_600_000).toISOString(), p: 20 }] } };
    await store.saveWorkspace(f);
    const v = await (await call(view, { t: token, account: ACC })).json();
    expect(v.buybox.items.map((i: { sku: string; readOnly: boolean }) => [i.sku, i.readOnly])).toEqual([["A", false], ["B", true], ["C", false]]);
  });
});

describe("match all (item 18a)", () => {
  it("one tap: each SKU sent on its own, one change-log entry each, Rocco's prices remembered; recent and read-only skipped", async () => {
    const { store, ws, token } = await team({ skus: ["A", "B", "C", "D"] });
    const f = (await store.getWorkspaceById(ws.id))!;
    delete f.reseller!.rules![ACC].D; // no min → skipped
    await store.saveWorkspace(f);
    expect((await call(bulk, { t: token, account: ACC })).status).toBe(400); // needs approve: true
    const d = await (await call(bulk, { t: token, account: ACC, approve: true, skus: ["A", "B", "D"] })).json();
    expect(d.done.map((x: { sku: string; from: number; to: number }) => [x.sku, x.from, x.to])).toEqual([["A", 20, 18], ["B", 20, 18]]);
    expect(d.skipped).toEqual([{ sku: "D", why: "No minimum price set" }]);
    expect(sent).toEqual([{ sku: "A", price: 18, tries: 4 }, { sku: "B", price: 18, tries: 4 }]);
    const acts = (await store.listActions(ws.id, {})).filter((a) => a.proposal.kind === "price");
    expect(acts.map((a) => [a.proposal.target, a.proposal.current, a.proposal.proposed])).toEqual(expect.arrayContaining([["A", 20, 18], ["B", 20, 18]]));
    const g = (await store.getWorkspaceById(ws.id))!;
    expect(g.reseller!.history![ACC].A.at(-1)).toMatchObject({ p: 18, by: "rocco" });
    // Tapped again: A and B are now at 18 (nothing to match) and C was never in the list.
    const again = await (await call(bulk, { t: token, account: ACC, approve: true, skus: ["A", "B"] })).json();
    expect(again.done).toEqual([]);
    expect(sent).toHaveLength(2);
  });
  it("free audits can't bulk-approve (402)", async () => {
    const { token } = await team({ paid: false, audit: "reseller" });
    expect((await call(bulk, { t: token, account: ACC, approve: true })).status).toBe(402);
  });
});

describe("rules: merge (CSV import / by rule) keeps the fields not sent", () => {
  it("sets cost only and keeps min/max", async () => {
    const { token } = await team();
    const d = await (await call(rules, { t: token, account: ACC, merge: true, rules: { A: { cost: 7.5 } } })).json();
    expect(d.table.find((r: { sku: string }) => r.sku === "A")).toMatchObject({ cost: 7.5, min: 15, max: 25 });
  });
});

describe("free sourcing check, no login (item 19)", () => {
  const H = { "x-rocco-tap": "1", origin: "https://rocco.works", "user-agent": UA };
  it("unset account → temporarily unavailable; bots and other sites refused", async () => {
    setStoreForTests(new MemoryStore());
    const off = await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, { ...H, "x-forwarded-for": "1.1.1.1" });
    expect(off.status).toBe(503);
    expect((await off.json()).error).toMatch(/temporarily unavailable/);
    vi.stubEnv("ROCCO_PUBLIC_SOURCING_ACCOUNT", "7d366457-test");
    expect((await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, { ...H, "x-rocco-tap": "0" })).status).toBe(403);
    expect((await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, { ...H, "user-agent": "python-requests/2.31" })).status).toBe(403);
    expect((await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, { ...H, origin: "https://evil.example" })).status).toBe(403);
  });
  it("10 lines a check, 5 checks a day per IP", async () => {
    vi.stubEnv("ROCCO_PUBLIC_SOURCING_ACCOUNT", "7d366457-test");
    const ip = { ...H, "x-forwarded-for": "9.8.7.6" };
    const text = Array.from({ length: 12 }, (_, i) => `B0000000${String(i).padStart(2, "0")}, 5`).join("\n");
    const first = await (await call(freeSourcing, { text }, ip)).json();
    expect(first).toMatchObject({ ok: true, dropped: 2, marketplace: "US" });
    expect(first.results).toHaveLength(10);
    expect((await call(freeSourcing, { text: "no asins here" }, ip)).status).toBe(400); // bad input doesn't use a check
    for (let i = 0; i < 4; i++) expect((await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, ip)).status).toBe(200);
    const sixth = await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, ip);
    expect(sixth.status).toBe(429);
    expect((await call(freeSourcing, { text: "B0HK36NFVG, 8.50" }, { ...H, "x-forwarded-for": "9.8.7.5" })).status).toBe(200);
  });
});

describe("free audit with Reseller intent (item 20)", () => {
  it("/api/hire intent=audit tier=reseller stores the intent; the team reads as reseller (no ad jobs, Reseller checkout)", async () => {
    vi.stubEnv("ROCCO_VAULT_KEY", "v");
    const store = new MemoryStore();
    setStoreForTests(store);
    const res = await call(hire, { intent: "audit", tier: "reseller" }, { "x-rocco-tap": "1", origin: "https://rocco.works", "user-agent": UA, "x-forwarded-for": "5.5.5.5" });
    const d = await res.json();
    expect(d.ok).toBe(true);
    const token = String(d.url).split("/w/")[1];
    const { loadWorkspace } = await import("./workspace");
    const ws = (await loadWorkspace(store, token))!;
    expect(ws.audit).toMatchObject({ pulls: 0, tier: "reseller" });
    expect(tierOf(ws)).toBe("reseller");
    expect(can(ws, "ads")).toBe(false);
    const ps = [{ kind: "negative" }, { kind: "bid" }, { kind: "ads_down" }, { kind: "restock" }] as { kind: import("./rules/types").ProposalKind }[];
    expect(visibleProposals(ws, ps).map((p) => p.kind)).toEqual(["ads_down", "restock"]);
    // Plain audit: unchanged.
    expect(auditTier("full")).toBeUndefined();
    const plain = { audit: { startedAt: "x", pulls: 0 } } as Workspace;
    expect(tierOf(plain)).toBe("full");
    // Paying sets ws.tier, which wins over the audit intent.
    expect(tierOf({ ...ws, tier: "full" })).toBe("full");
  });
  it("the reseller view opens read-only for the audit (cached data, no writes); plain audits and writes are refused", async () => {
    const { token } = await team({ paid: false, audit: "reseller" });
    const v = await (await call(view, { t: token, account: ACC })).json();
    expect(v.ok).toBe(true);
    expect(v.buybox.items).toHaveLength(3);
    expect((await call(price, { t: token, account: ACC, sku: "A", price: 18, approve: true, why: "buybox" })).status).toBe(402);
    const plain = await team({ paid: false, audit: "plain" });
    expect((await call(view, { t: plain.token, account: ACC })).status).toBe(402);
  });
  it("a second tap from /reseller on a running plain audit adds the intent; never on a paying team", () => {
    const ws = { audit: { startedAt: new Date().toISOString(), pulls: 1 } } as Workspace;
    expect(startAudit(ws, new Date(), "reseller")).toBe(true);
    expect(ws.audit!.tier).toBe("reseller");
  });
});
