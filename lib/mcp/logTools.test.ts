import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { createWorkspace } from "../workspace";
import type { Workspace } from "../store/types";

type Out = { isError?: boolean; content: { type: string; text: string }[] };
let store: MemoryStore, ws: Workspace, token: string;
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
async function call(name: string, args: Record<string, unknown> = {}) {
  const fresh = (await store.getWorkspaceById(ws.id))!;
  const server = buildServer({ store, ws: fresh, token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const r = (await client.callTool({ name, arguments: args })) as Out;
  return { err: !!r.isError, text: r.content.map((c) => c.text).join("\n") };
}
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

beforeEach(async () => {
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: A, name: "Main", country: "US", connectedAt: "2026-01-01" }, { id: B, name: "Client UK", country: "UK", connectedAt: "2026-01-01" }] };
  await store.saveWorkspace(ws);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("Rocco Logs through the connector", () => {
  it("lists the three log tools", async () => {
    const server = buildServer({ store, ws, token });
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "t", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const names = (await client.listTools()).tools.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(["log_change", "account_log", "account_log_summary"]));
  });

  it("log_change validates, asks for the account, refuses secrets, then logs", async () => {
    expect((await call("log_change", { area: "bid", entity: "keyword gym", tool: "Helium 10" })).text).toMatch(/Say which account/);
    expect((await call("log_change", { account: "Main", area: "bid", entity: "keyword gym", tool: "Helium 10", why: "password=hunter22" })).err).toBe(true);
    const ok = await call("log_change", { account: "Main", area: "bid", entity: "keyword gym", tool: "Helium 10", from: "0.9", to: "1.8", why: "rank push" });
    expect(ok.err).toBe(false);
    expect(ok.text).toContain("Logged: Main · bid · keyword gym (0.9 → 1.8) · by Helium 10");
    const e = await store.listLogEntries(ws.id);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ source: "reported", accountId: A, raw: { via: "connector" } });
  });

  it("account_log filters across accounts and shows outside changes", async () => {
    await store.saveLogEntries([
      { id: "h1", workspaceId: ws.id, accountId: B, at: ago(5), area: "budget", entity: "UK Auto", campaign: "UK Auto", entityId: "9", from: "20", to: "50", source: "amazon_history", raw: { entityType: "CAMPAIGN" } },
      { id: "r1", workspaceId: ws.id, accountId: A, at: ago(3), area: "listing", entity: "SKU1 title", entityId: "SKU1", to: "New title", source: "reported", tool: "Seller Central", raw: { field: "title" } },
    ]);
    const all = (await call("account_log")).text;
    expect(all).toContain("2 changes");
    expect(all).toContain("by Outside Rocco · tool unknown");
    expect(all).toContain("not yet seen in Amazon's data");
    const out = (await call("account_log", { source: "outside" })).text;
    expect(out).toContain("UK Auto");
    expect(out).not.toContain("SKU1");
    expect((await call("account_log", { account: "Client UK", area: "listing" })).text).toMatch(/No changes match/);
    expect((await call("account_log", { account: "nope" })).err).toBe(true);
  });

  it("account_log_summary rolls up each account with alerts", async () => {
    await store.saveLogEntries([{ id: "h1", workspaceId: ws.id, accountId: B, at: ago(5), area: "budget", entity: "UK Auto", campaign: "UK Auto", entityId: "9", from: "20", to: "50", source: "amazon_history" }]);
    const t = (await call("account_log_summary", { days: 7 })).text;
    expect(t).toMatch(/Client UK \(UK\): 1 change \(Outside Rocco 1\); outside Rocco 1/);
    expect(t).toMatch(/Main \(US\): 0 changes/);
    expect(t).toMatch(/budget on “UK Auto” raised 150%/);
    expect(t).toContain("not Sponsored Display");
  });

  it("refuses when Amazon isn't connected", async () => {
    ws.amazon = { accounts: [] }; await store.saveWorkspace(ws);
    expect((await call("account_log")).err).toBe(true);
  });
});
