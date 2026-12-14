import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { grantTrial } from "../test-utils";
import { createWorkspace } from "../workspace";
import { APLUS_SLOTS, type Concept } from "../creative";
import { applyMakeoverPayment } from "../makeover";
import { findProduct, widgetHtml, APLUS_UI } from "./aplusTools";
import type { Workspace } from "../store/types";

const concepts: Concept[] = APLUS_SLOTS.map((slot) => ({ slot, title: `Idea ${slot}`, why: "because", prompt: `A clean photo of the journal for ${slot}, warm light`, negative: "", aspect: "1:1", headline: `Head ${slot}`, body: `Body ${slot}`, section: slot.startsWith("feature") ? "Why it works" : slot.startsWith("step") ? "How it works" : "" }));
const published: string[][] = [];
const undone: string[] = [];
vi.mock("../aplus-flow", async (orig) => ({
  ...(await orig<typeof import("../aplus-flow")>()),
  planImages: vi.fn(async () => ({ ok: true, concepts: structuredClone(concepts), photos: ["https://img.example/main.jpg"], asin: "B0TESTTEST", title: "Habit Journal", site: { url: "https://brand.example/p", sections: 12, photos: 6 } })),
  renderNow: vi.fn(async (_ws: unknown, account: { id: string }, sku: string, kind: string, concept: Concept) => ({ id: `rec-${concept.slot}-${Math.random().toString(16).slice(2, 8)}`, at: "", by: "x", account: account.id, sku, kind, concept, status: "ready", images: [`https://img.example/${concept.slot}.png`] })),
  publishAplus: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, _sku: string, parts: { slot: string }[]) => { published.push(parts.map((p) => p.slot)); return { ok: true, replaced: true, asin: "B0TESTTEST", items: [] }; }),
  undoAplus: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, sku: string) => { undone.push(sku); return { ok: true, asin: "B0TESTTEST" }; }),
}));
vi.mock("../aplus-images", async (orig) => ({ ...(await orig<typeof import("../aplus-images")>()), currentAplusKey: vi.fn(async () => "old-key") }));

type Out = { isError?: boolean; content: { type: string; text: string }[]; structuredContent?: { html?: string } };
let store: MemoryStore, ws: Workspace, token: string, client: Client;
const ACCT = "11111111-1111-1111-1111-111111111111";

async function call(name: string, args: Record<string, unknown> = {}) {
  const fresh = (await store.getWorkspaceById(ws.id))!;
  const server = buildServer({ store, ws: fresh, token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const r = (await client.callTool({ name, arguments: args })) as Out;
  return { err: !!r.isError, text: r.content.map((c) => c.text).join("\n"), sc: r.structuredContent };
}
const idIn = (t: string, k: string) => t.match(new RegExp(`${k} "([0-9a-f]+)"`))?.[1];

beforeEach(async () => {
  published.length = 0; undone.length = 0;
  vi.stubEnv("DATADOE_API_KEY", "k");
  vi.stubEnv("GEMINI_API_KEY", "g");
  vi.stubEnv("DODO_PRODUCT_ID_MAKEOVER", "pdt_makeover");
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: ACCT, name: "main", country: "US", connectedAt: "2026-01-01" }], products: { [ACCT]: { at: "", items: [{ sku: "HN-JOURNAL", asin: "B0TESTTEST", title: "Habit Nest Weightlifting Journal", sales: 900, units: 30, fees: 0, cogs: 0, adSpend: 0, refunds: 0, profit: 0, cogsMissing: false, margin: null, breakevenAcos: null }] } } };
  await store.saveWorkspace(ws);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("A+ skill through the Rocco connector", () => {
  it("finds the listing by SKU, ASIN or title words", () => {
    expect(findProduct(ws, ACCT, "hn-journal")).toMatchObject({ sku: "HN-JOURNAL" });
    expect(findProduct(ws, ACCT, "B0TESTTEST")).toMatchObject({ sku: "HN-JOURNAL" });
    expect(findProduct(ws, ACCT, "weightlifting journal")).toMatchObject({ sku: "HN-JOURNAL" });
    expect(findProduct(ws, ACCT, "B0ZZZZZZZZ")).toHaveProperty("list");
    expect(findProduct(ws, ACCT)).toHaveProperty("list");
  });

  it("no plan: free preview in Claude → $19 link → paid → yes → on Amazon once → undo", async () => {
    const plan = await call("aplus_plan", { product: "HN-JOURNAL", note: "like https://brand.example/p" });
    expect(plan.err).toBe(false);
    expect(plan.text).toMatch(/Banner: Head banner/);
    expect(plan.text).toMatch(/### How it works/);
    expect(plan.text).toMatch(/free for this listing/);
    const draft = idIn(plan.text, "draft_id")!;

    const made = await call("aplus_make_images", { draft_id: draft, edits: [{ slot: "banner", headline: "Lift with a plan" }] });
    expect(made.err).toBe(false);
    expect(made.text).toMatch(/aplus-preview\//);
    expect(made.sc?.html).toMatch(/Lift with a plan/);
    expect(made.sc?.html).toMatch(/step4\.png/);

    const pay = await call("aplus_prepare_publish", { draft_id: draft });
    expect(pay.err).toBe(false);
    expect(pay.text).toMatch(/\$19 for this listing/);
    expect(pay.text).toMatch(/pdt_makeover/);
    expect(idIn(pay.text, "confirm_id")).toBeUndefined();

    // A second listing gets no free preview.
    const w = (await store.getWorkspaceById(ws.id))!;
    applyMakeoverPayment(w, "pay_1", true);
    await store.saveWorkspace(w);

    const prep = await call("aplus_prepare_publish", { draft_id: draft });
    expect(prep.text).toMatch(/replaces the A\+ page that's live/);
    const id = idIn(prep.text, "confirm_id")!;
    expect(published).toEqual([]);
    expect((await call("aplus_publish", { confirm_id: "deadbeef" })).err).toBe(true);
    const out = await call("aplus_publish", { confirm_id: id });
    expect(out.err).toBe(false);
    expect(published).toEqual([[...APLUS_SLOTS]]);
    expect((await call("aplus_publish", { confirm_id: id })).err).toBe(true); // one use
    const after = (await store.getWorkspaceById(ws.id))!;
    expect(after.makeovers?.used).toEqual([`${ACCT}:HN-JOURNAL`]);

    expect((await call("aplus_undo", { product: "B0TESTTEST" })).err).toBe(false);
    expect(undone).toEqual(["HN-JOURNAL"]);
  });

  it("the free preview is one listing; a plan uses its included listings", async () => {
    const w = (await store.getWorkspaceById(ws.id))!;
    w.makeovers = { used: [], paid: [], previews: [`${ACCT}:OTHER`] };
    await store.saveWorkspace(w);
    const draft = idIn((await call("aplus_plan", { product: "HN-JOURNAL" })).text, "draft_id")!;
    const blocked = await call("aplus_make_images", { draft_id: draft });
    expect(blocked.text).toMatch(/This listing is \$19/);
    expect(blocked.sc).toBeUndefined();

    await grantTrial(store, ws.id);
    const ok = await call("aplus_make_images", { draft_id: draft });
    expect(ok.sc?.html).toMatch(/banner\.png/);
    const prep = await call("aplus_prepare_publish", { draft_id: draft });
    expect(idIn(prep.text, "confirm_id")).toBeTruthy(); // included in the plan, no payment link
  });

  it("asks to connect Amazon first, and serves the in-chat preview", async () => {
    const w = (await store.getWorkspaceById(ws.id))!;
    w.amazon = undefined; await store.saveWorkspace(w);
    const r = await call("aplus_plan", { product: "HN-JOURNAL" });
    expect(r.err).toBe(true);
    expect(r.text).toMatch(/connected first/);
    const tools = (await client.listTools()).tools;
    expect(tools.find((t) => t.name === "aplus_make_images")?._meta).toMatchObject({ ui: { resourceUri: APLUS_UI } });
    expect(tools.find((t) => t.name === "aplus_publish")?.annotations?.destructiveHint).toBe(true);
    const res = await client.readResource({ uri: APLUS_UI });
    expect(res.contents[0].mimeType).toBe("text/html;profile=mcp-app");
    expect(widgetHtml()).toMatch(/ui\/initialize/);
  });
});
