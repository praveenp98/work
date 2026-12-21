import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { grantTrial } from "../test-utils";
import { createWorkspace } from "../workspace";
import type { Workspace } from "../store/types";
import { accountDue, planAccount, publishMonth, undoMonth } from "../listing-calendar";

const ACCT = "11111111-1111-1111-1111-111111111111";
const writes: { field: string; value: unknown; by: string }[] = [];
const undone: string[] = [];
let live = { sku: "HN-JOURNAL", asin: "B0TESTTEST", brand: "Habitly", title: "Habitly Weightlifting Journal for Workouts", bullets: ["TRACK EVERY SET: Log reps and weights for every workout.", "BUILT TO LAST: Thick pages and a hard cover.", "SMALL AND LIGHT: Fits any gym bag."], keywords: "fitness notebook", images: [] as string[] };
let exports = 0;

/** 9 weeks of SQP up to last Monday: "gym log book" doubles in the latest 4 weeks. */
function sqpCsv(): string {
  const head = "seller_or_vendor_id,child_asin,date,search_query,search_query_volume,search_query_total_impression_count,child_asin_impression_count,child_asin_click_count,search_query_total_click_count,child_asin_purchase_count,search_query_total_purchase_count";
  const last = new Date(); last.setUTCDate(last.getUTCDate() - ((last.getUTCDay() + 6) % 7) - 7);
  const lines = [head];
  for (let k = 0; k < 8; k++) {
    const d = new Date(last); d.setUTCDate(d.getUTCDate() - 7 * k);
    const w = d.toISOString().slice(0, 10);
    lines.push(`${ACCT},B0TESTTEST,${w},weightlifting journal,2000,10000,800,60,300,8,40`);
    lines.push(`${ACCT},B0TESTTEST,${w},gym log book,${k < 4 ? 900 : 400},5000,100,5,150,1,20`);
  }
  return lines.join("\n");
}
vi.mock("../datadoe-sync", async (orig) => ({
  ...(await orig<typeof import("../datadoe-sync")>()),
  findSource: vi.fn(async () => ({ id: "src", name: "sqp", requiresDatePeriod: true })),
  exportCsv: vi.fn(async (_ids: unknown, _src: unknown, _p: unknown, _now: unknown, range?: unknown) => { exports++; return range ? "seller_or_vendor_id,child_asin,date,search_query\n" : sqpCsv(); }),
}));
vi.mock("../rank-data", async (orig) => ({ ...(await orig<typeof import("../rank-data")>()), baForRank: vi.fn(async () => []) }));
vi.mock("../listing-copy", async (orig) => ({
  ...(await orig<typeof import("../listing-copy")>()),
  writeMonthBullet: vi.fn(async () => ({ bullet: "LOG BOOK FOR THE GYM: A simple gym log book that keeps every workout in one place, set by set.", searchTerms: "training diary" })),
}));
vi.mock("../listings", async (orig) => ({ ...(await orig<typeof import("../listings")>()), fetchListings: vi.fn(async () => ({ listings: [live] })) }));
vi.mock("../listing-write", async (orig) => ({
  ...(await orig<typeof import("../listing-write")>()),
  writeListingField: vi.fn(async (store: { saveWorkspace: (w: unknown) => Promise<void> }, w: Workspace, _a: unknown, _sku: string, field: string, value: unknown, by: string) => {
    writes.push({ field, value, by });
    const edit = { id: `e-${field}-${writes.length}`, account: ACCT, sku: "HN-JOURNAL", at: new Date().toISOString(), by, field, before: "", after: "", status: "applied", followUpAt: "" };
    w.amazon = { ...(w.amazon ?? { accounts: [] }), listingEdits: [...(w.amazon?.listingEdits ?? []), edit as never] };
    await store.saveWorkspace(w);
    return { ok: true, edit };
  }),
  undoListingEdit: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, id: string) => { undone.push(id); return { ok: true }; }),
}));

type Out = { isError?: boolean; content: { type: string; text: string }[] };
let store: MemoryStore, ws: Workspace, token: string;
async function call(name: string, args: Record<string, unknown> = {}) {
  const fresh = (await store.getWorkspaceById(ws.id))!;
  const server = buildServer({ store, ws: fresh, token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const r = (await client.callTool({ name, arguments: args })) as Out;
  return { err: !!r.isError, text: r.content.map((c) => c.text).join("\n") };
}
const confirmIn = (t: string) => t.match(/confirm_id: \*\*([0-9a-f]+)\*\*/)?.[1];
const account = { id: ACCT, name: "main", country: "US", connectedAt: "2026-01-01" };

beforeEach(async () => {
  writes.length = 0; undone.length = 0; exports = 0;
  live = { ...live, bullets: ["TRACK EVERY SET: Log reps and weights for every workout.", "BUILT TO LAST: Thick pages and a hard cover.", "SMALL AND LIGHT: Fits any gym bag."], keywords: "fitness notebook" };
  vi.stubEnv("DATADOE_API_KEY", "k");
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [account], products: { [ACCT]: { at: "", items: [{ sku: "HN-JOURNAL", asin: "B0TESTTEST", title: "Weightlifting Journal", sales: 900, units: 30, fees: 0, cogs: 0, adSpend: 0, refunds: 0, profit: 0, cogsMissing: false, margin: null, breakevenAcos: null }] } } };
  await store.saveWorkspace(ws);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("planAccount (reads only)", () => {
  it("plans the best seller from SQP, writes the new bullet in, changes nothing in Amazon", async () => {
    expect(accountDue(ws, account)).toBe(true);
    const r = await planAccount(store, ws.id, account);
    expect(r.planned).toEqual(["HN-JOURNAL"]);
    const m = (await store.getWorkspaceById(ws.id))!.amazon!.listingPlan![ACCT]["HN-JOURNAL"];
    expect(m.status).toBe("draft");
    expect(m.plan.rising.map((s) => s.search)).toContain("gym log book");
    expect(m.plan.locked.titleWords).toEqual(expect.arrayContaining(["habitly", "weightlifting", "journal"]));
    expect(m.draft.bullets.some((b) => b.startsWith("LOG BOOK FOR THE GYM"))).toBe(true);
    expect(m.draft.keywords).toMatch(/training/);
    expect(writes).toHaveLength(0);
    // planned this month: not due again (until a season's window opens or next month)
    const fresh = (await store.getWorkspaceById(ws.id))!;
    expect(accountDue(fresh, account)).toBe(false);
  });
});

describe("publishMonth / undoMonth", () => {
  it("puts the approved parts live with the approver, then Undo puts the old text back", async () => {
    await planAccount(store, ws.id, account);
    let w = (await store.getWorkspaceById(ws.id))!;
    const r = await publishMonth(store, w, account, "HN-JOURNAL", ["bullets", "keywords"], "Sam (listing calendar)");
    expect(r.ok).toBe(true);
    expect(writes.map((x) => x.field)).toEqual(["bullets", "keywords"]);
    expect(writes[0].by).toBe("Sam (listing calendar)");
    w = (await store.getWorkspaceById(ws.id))!;
    const m = w.amazon!.listingPlan![ACCT]["HN-JOURNAL"];
    expect(m.status).toBe("live");
    expect(m.editIds).toHaveLength(2);
    // second publish refused: not a draft any more
    expect((await publishMonth(store, w, account, "HN-JOURNAL", ["bullets"], "Sam")).ok).toBe(false);
    const u = await undoMonth(store, w, account, "HN-JOURNAL");
    expect(u.ok).toBe(true);
    expect(undone).toEqual(m.editIds);
    expect((await store.getWorkspaceById(ws.id))!.amazon!.listingPlan![ACCT]["HN-JOURNAL"].status).toBe("undone");
  });

  it("refuses when the live listing changed since the plan", async () => {
    await planAccount(store, ws.id, account);
    live = { ...live, bullets: ["SOMEONE ELSE: changed this bullet in Seller Central."] };
    const w = (await store.getWorkspaceById(ws.id))!;
    const r = await publishMonth(store, w, account, "HN-JOURNAL", ["bullets"], "Sam");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/changed since/);
    expect(writes).toHaveLength(0);
  });
});

describe("connector tools", () => {
  it("listing_calendar before a plan points to prepare", async () => {
    await grantTrial(store, ws.id);
    const r = await call("listing_calendar");
    expect(r.err).toBe(false);
    expect(r.text).toMatch(/listing_month_prepare/);
  });

  it("prepare → confirm id → publish once; wrong or reused ids change nothing", async () => {
    await grantTrial(store, ws.id);
    const p = await call("listing_month_prepare", { product: "HN-JOURNAL" });
    expect(p.err).toBe(false);
    expect(p.text).toMatch(/Locked/);
    expect(p.text).toMatch(/LOG BOOK FOR THE GYM/);
    const id = confirmIn(p.text)!;
    expect(id).toBeTruthy();
    expect(writes).toHaveLength(0);
    expect((await call("listing_month_publish", { confirm_id: "nope", parts: ["bullets"] })).err).toBe(true);
    const ok = await call("listing_month_publish", { confirm_id: id, parts: ["bullets", "search_terms"] });
    expect(ok.err).toBe(false);
    expect(ok.text).toMatch(/listing_undo/);
    expect(writes.map((x) => x.field)).toEqual(["bullets", "keywords"]);
    expect((await call("listing_month_publish", { confirm_id: id, parts: ["bullets"] })).err).toBe(true);
    const cal = await call("listing_calendar");
    expect(cal.text).toMatch(/live/);
  });

  it("searches from another connected tool go into the plan, labelled", async () => {
    await grantTrial(store, ws.id);
    const p = await call("listing_month_prepare", { product: "HN-JOURNAL", outside_searches: ["workout planner for women"], outside_tool: "RankTool" });
    expect(p.err).toBe(false);
    expect(p.text).toMatch(/Searches from RankTool/);
    expect(p.text).toMatch(/workout planner for women/);
    expect(writes).toHaveLength(0);
  });

  it("listing_event_add saves the seller's own event and changes nothing in Amazon", async () => {
    await grantTrial(store, ws.id);
    const r = await call("listing_event_add", { name: "Spring launch", month: 3, day: 20, words: ["spring workout"] });
    expect(r.err).toBe(false);
    expect(r.text).toMatch(/03-20/);
    const w = (await store.getWorkspaceById(ws.id))!;
    expect(Object.values(w.amazon?.listingEvents ?? {})[0]?.[0]).toMatchObject({ name: "Spring launch", date: "03-20", words: ["spring workout"] });
    expect((await call("listing_event_add", { name: "Bad", month: 2, day: 30 })).err).toBe(true);
    expect(writes).toHaveLength(0);
    const cal = await call("listing_calendar");
    expect(cal.text).toMatch(/Spring launch/);
  });

  it("the free first look can plan but not publish", async () => {
    const w = (await store.getWorkspaceById(ws.id))!;
    w.audit = { startedAt: new Date().toISOString() } as never;
    await store.saveWorkspace(w);
    const p = await call("listing_month_prepare", { product: "HN-JOURNAL" });
    const id = confirmIn(p.text);
    const pub = await call("listing_month_publish", { confirm_id: id ?? "x", parts: ["bullets"] });
    expect(pub.err).toBe(true);
    expect(writes).toHaveLength(0);
  });
});
