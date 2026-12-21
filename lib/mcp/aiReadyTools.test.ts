import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { grantTrial } from "../test-utils";
import { createWorkspace } from "../workspace";
import type { AiReady } from "../ai-ready";
import type { Workspace } from "../store/types";

const fakeCheck = (source: AiReady["source"]): AiReady => ({
  version: "t", at: new Date().toISOString(), asin: "B0TESTTEST", title: "Weightlifting Journal", brand: "Habitly", bullets: ["old"], source,
  questions: [{ id: "q1", q: "Does it lie flat?", from: "searches" }, { id: "q2", q: "How many weeks does it cover?", from: "category" }],
  checks: [{ id: "q1", status: "answered", quote: "lies flat" }, { id: "q2", status: "missing", quote: "" }],
  score: { answered: 1, half: 0, missing: 1, total: 2, points: 1, pct: 50 },
  fixes: { bullets: [{ text: "COVERS [fill in: weeks] WEEKS: Plan every session.", answers: ["q2"] }], aplus: { headline: "", items: [] }, callouts: [] },
  prompts: ["best workout journal"], searches: 1,
});
const ran: string[] = [];
vi.mock("../ai-ready-account", () => ({
  aiCheckProduct: vi.fn(async (_s: unknown, _w: unknown, _a: unknown, sku: string) => { ran.push(sku); return { ok: true, result: { ...fakeCheck("account"), sku } }; }),
}));
vi.mock("../amazon-page", async (orig) => ({
  ...(await orig<typeof import("../amazon-page")>()),
  readAmazonPage: vi.fn(async () => ({ ok: true, url: "https://www.amazon.com/dp/B0OTHER000", listing: { sku: "link-B0OTHER000", asin: "B0OTHER000", title: "Other journal", bullets: [], keywords: "", issues: [], status: [] } })),
}));
vi.mock("../ai-ready", async (orig) => ({
  ...(await orig<typeof import("../ai-ready")>()),
  aiShoppingCheck: vi.fn(async () => fakeCheck("page")),
}));

type Out = { isError?: boolean; content: { type: string; text: string }[] };
let store: MemoryStore, ws: Workspace, token: string;
const ACCT = "11111111-1111-1111-1111-111111111111";
async function call(args: Record<string, unknown> = {}) {
  const fresh = (await store.getWorkspaceById(ws.id))!;
  const server = buildServer({ store, ws: fresh, token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const r = (await client.callTool({ name: "ai_shopping_check", arguments: args })) as Out;
  return { err: !!r.isError, text: r.content.map((c) => c.text).join("\n") };
}

beforeEach(async () => {
  ran.length = 0;
  vi.stubEnv("DATADOE_API_KEY", "k");
  vi.stubEnv("ANTHROPIC_API_KEY", "k");
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: ACCT, name: "main", country: "US", connectedAt: "2026-01-01" }], products: { [ACCT]: { at: "", items: [{ sku: "HN-JOURNAL", asin: "B0TESTTEST", title: "Weightlifting Journal", sales: 900, units: 30, fees: 0, cogs: 0, adSpend: 0, refunds: 0, profit: 0, cogsMissing: false, margin: null, breakevenAcos: null }] } } };
  await store.saveWorkspace(ws);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("ai_shopping_check", () => {
  it("is listed as read only", async () => {
    const server = buildServer({ store, ws, token });
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const t = (await client.listTools()).tools.find((x) => x.name === "ai_shopping_check");
    expect(t?.annotations?.readOnlyHint).toBe(true);
  });

  it("needs a plan or the free first look for an account product, then checks and reuses a fresh one", async () => {
    expect((await call({ product: "HN-JOURNAL" })).text).toMatch(/Connect Amazon first/);
    await grantTrial(store, ws.id);
    const t = (await call({ product: "journal" })).text;
    expect(ran).toEqual(["HN-JOURNAL"]);
    expect(t).toMatch(/Answers 1 of 2/);
    expect(t).toMatch(/1\. Does it lie flat\? · ✅ answered: "lies flat"/);
    expect(t).toMatch(/\[fill in: …\] marks a fact only the seller knows/);
    expect(t).toMatch(/listing_copy_draft/);
    // Saved by the real helper in production; here, save it as the route would, then the tool reuses it.
    const w = (await store.getWorkspaceById(ws.id))!;
    w.amazon!.aiReady = { [ACCT]: { B0TESTTEST: { ...fakeCheck("account"), sku: "HN-JOURNAL" } } };
    await store.saveWorkspace(w);
    await call({ product: "HN-JOURNAL" });
    expect(ran).toEqual(["HN-JOURNAL"]);
    await call({ product: "HN-JOURNAL", fresh: true });
    expect(ran).toEqual(["HN-JOURNAL", "HN-JOURNAL"]);
  });

  it("checks any product link from its public page", async () => {
    const t = (await call({ link: "https://www.amazon.com/dp/B0OTHER000" })).text;
    expect(t).toMatch(/the public product page/);
    expect(ran).toEqual([]);
  });
});
