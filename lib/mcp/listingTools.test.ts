import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { grantTrial } from "../test-utils";
import { createWorkspace } from "../workspace";
import type { Workspace } from "../store/types";

const writes: { field: string; value: unknown }[] = [];
const undone: string[] = [];
vi.mock("../listings", async (orig) => ({
  ...(await orig<typeof import("../listings")>()),
  fetchListings: vi.fn(async () => ({ listings: [{ sku: "HN-JOURNAL", asin: "B0TESTTEST", title: "Old title", bullets: ["old"], keywords: "old words", images: [] }] })),
}));
vi.mock("../listing-copy", async (orig) => ({
  ...(await orig<typeof import("../listing-copy")>()),
  writeListingCopy: vi.fn(async () => ({ titles: [{ style: "search", text: "Title A" }, { style: "clear", text: "Title B" }, { style: "bold", text: "Title C" }], bullets: ["B1", "B2", "B3", "B4", "B5"], searchTerms: "gym log book", searches: ["workout journal"], missing: [] })),
}));
vi.mock("../listing-write", async (orig) => ({
  ...(await orig<typeof import("../listing-write")>()),
  writeListingField: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, _sku: string, field: string, value: unknown) => { writes.push({ field, value }); return { ok: true, edit: { id: `e-${field}`, status: "done" } }; }),
  undoListingEdit: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, id: string) => { undone.push(id); return { ok: true }; }),
}));

type Out = { isError?: boolean; content: { type: string; text: string }[] };
let store: MemoryStore, ws: Workspace, token: string;
const ACCT = "11111111-1111-1111-1111-111111111111";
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

beforeEach(async () => {
  writes.length = 0; undone.length = 0;
  vi.stubEnv("DATADOE_API_KEY", "k");
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: ACCT, name: "main", country: "US", connectedAt: "2026-01-01" }], products: { [ACCT]: { at: "", items: [{ sku: "HN-JOURNAL", asin: "B0TESTTEST", title: "Weightlifting Journal", sales: 900, units: 30, fees: 0, cogs: 0, adSpend: 0, refunds: 0, profit: 0, cogsMissing: false, margin: null, breakevenAcos: null }] } } };
  await store.saveWorkspace(ws);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("listing copy + keyword watch through the Rocco connector", () => {
  it("keyword_watch says what's missing, then lists searches with a next step", async () => {
    expect((await call("keyword_watch")).text).toMatch(/No keyword data yet/);
    const w = (await store.getWorkspaceById(ws.id))!;
    w.amazon!.pro = { [ACCT]: { at: "2026-12-15T00:00:00Z", keywords: { source: "sqp", weeks: 4, rows: [{ search: "workout journal", source: "sqp", imprShare: 0.04, imprSharePrev: 0.08, clickShare: 0.05, buyShare: 0.06, volume: 12000, trend: "down", next: "Slipping: check the bid." }] } } as never };
    await store.saveWorkspace(w);
    const t = (await call("keyword_watch")).text;
    expect(t).toContain("workout journal");
    expect(t).toContain("▼ down");
    expect(t).toContain("Slipping");
  });

  it("drafts, publishes only with the confirm id, once, and undoes", async () => {
    await grantTrial(store, ws.id);
    const d = await call("listing_copy_draft", { product: "HN-JOURNAL" });
    expect(d.err).toBe(false);
    expect(d.text).toContain("Title B");
    const id = confirmIn(d.text)!;
    expect(id).toBeTruthy();
    expect((await call("listing_copy_publish", { confirm_id: "nope", parts: ["title"] })).err).toBe(true);
    const p = await call("listing_copy_publish", { confirm_id: id, parts: ["title", "search_terms"], title_choice: 2 });
    expect(p.err).toBe(false);
    expect(writes).toEqual([{ field: "title", value: "Title B" }, { field: "keywords", value: "gym log book" }]);
    expect((await call("listing_copy_publish", { confirm_id: id, parts: ["title"] })).err).toBe(true);
    const w = (await store.getWorkspaceById(ws.id))!;
    w.amazon!.listingEdits = [{ id: "e-title", account: ACCT, sku: "HN-JOURNAL", field: "title" } as never];
    await store.saveWorkspace(w);
    expect((await call("listing_undo", { edit_id: "e-title" })).err).toBe(false);
    expect(undone).toEqual(["e-title"]);
  });

  it("refuses to publish without an active plan", async () => {
    const d = await call("listing_copy_draft", { product: "HN-JOURNAL" });
    const id = confirmIn(d.text);
    const p = await call("listing_copy_publish", { confirm_id: id ?? "x", parts: ["title"] });
    expect(p.err).toBe(true);
    expect(writes).toEqual([]);
  });

  it("rocco_usage reports makeovers and limits", async () => {
    const t = (await call("rocco_usage")).text;
    expect(t).toMatch(/makeovers/);
    expect(t).toMatch(/300 Amazon changes/);
  });
});
