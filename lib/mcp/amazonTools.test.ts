import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { grantTrial, loadFixture } from "../test-utils";
import { createWorkspace, runAnalysis } from "../workspace";
import type { Workspace } from "../store/types";

const applied: string[][] = [];
vi.mock("../apply", async (orig) => ({
  ...(await orig<typeof import("../apply")>()),
  applyMany: vi.fn(async (_account: string, ps: { code: string }[]) => { applied.push(ps.map((p) => p.code)); return ps.map((p) => ({ code: p.code, status: "applied" as const, actionId: "act-12345678" })); }),
}));
const undone: string[] = [];
vi.mock("../undo", async (orig) => ({
  ...(await orig<typeof import("../undo")>()),
  canUndo: (a: { status: string }) => a.status !== "reverted",
  undoInAmazon: vi.fn(async (_account: string, a: { code: string }) => { undone.push(a.code); return { ok: true as const, back: "old value back" }; }),
}));

type Out = { isError?: boolean; content: { type: string; text: string }[] };
let store: MemoryStore, ws: Workspace, token: string, client: Client;

async function connect() {
  const fresh = (await store.getWorkspaceById(ws.id))!;
  const server = buildServer({ store, ws: fresh, token });
  const [a, b] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
}
const call = async (name: string, args: Record<string, unknown> = {}) => { await connect(); const r = (await client.callTool({ name, arguments: args })) as Out; return { err: !!r.isError, text: r.content.map((c) => c.text).join("\n") }; };
const codesIn = (t: string) => [...t.matchAll(/^Codes: (.+)$/gm)].flatMap((m) => m[1].split(", "));
const confirmIn = (t: string) => t.match(/confirm_id "([0-9a-f]+)"/)?.[1];

beforeEach(async () => {
  applied.length = 0; undone.length = 0;
  vi.stubEnv("DATADOE_API_KEY", "k");
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  await runAnalysis(store, ws, "main", loadFixture("sp-search-term-report.csv"));
  const w = await grantTrial(store, ws.id);
  w.amazon = { accounts: [{ id: "11111111-1111-1111-1111-111111111111", name: "main", country: "US", connectedAt: "2026-01-01" }] };
  await store.saveWorkspace(w);
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("Amazon through the Rocco connector", () => {
  it("lists the new tools, marks the live ones destructive, and the instructions say yes comes first", async () => {
    await connect();
    const tools = (await client.listTools()).tools;
    const by = (n: string) => tools.find((t) => t.name === n);
    expect(by("todays_jobs")?.annotations?.readOnlyHint).toBe(true);
    expect(by("prepare_changes")?.annotations?.destructiveHint).toBe(false);
    expect(by("make_changes")?.annotations?.destructiveHint).toBe(true);
    expect(by("undo_change")?.annotations?.destructiveHint).toBe(true);
    expect(client.getInstructions()).toMatch(/only after a clear yes, make_changes/);
    expect(client.getInstructions()).not.toMatch(/never changes anything itself/);
  });

  it("today's jobs show the dashboard's codes and how to approve", async () => {
    const { err, text } = await call("todays_jobs");
    expect(err).toBe(false);
    expect(text).toMatch(/## Today's work · main/);
    expect(text).toMatch(/In Amazon: /);
    expect(codesIn(text).length).toBeGreaterThan(0);
    expect(text).toMatch(/call prepare_changes/);
  });

  it("prepare → yes → make: made in Amazon once, logged as approved in Claude", async () => {
    const [code] = codesIn((await call("todays_jobs")).text);
    const prep = await call("prepare_changes", { codes: [code] });
    expect(prep.err).toBe(false);
    expect(prep.text).toMatch(/Make these 1 change in main on Amazon now\?/);
    const id = confirmIn(prep.text)!;
    expect(applied).toEqual([]); // preparing changes nothing

    expect((await call("make_changes", { confirm_id: "deadbeef" })).err).toBe(true);
    const made = await call("make_changes", { confirm_id: id });
    expect(made.err).toBe(false);
    expect(made.text).toMatch(/Made 1 change in main/);
    expect(applied).toEqual([[code]]);
    const logged = (await store.listActions(ws.id, {}))[0];
    expect(logged.code).toBe(code);
    expect(logged.note).toMatch(/made by Rocco in Amazon.*approved in Claude/);
    expect((await store.getWorkspaceById(ws.id))!.mcpConfirm).toBeUndefined();
    // The id works once.
    expect((await call("make_changes", { confirm_id: id })).err).toBe(true);
    expect(applied.length).toBe(1);

    // Undo: revert_changes won't just mark a live change reverted; undo_change puts it back in Amazon.
    const short = logged.id.slice(0, 8);
    const rv = await call("revert_changes", { change_ids: [short] });
    expect(rv.err).toBe(true);
    expect(rv.text).toMatch(/undo_change/);
    const u = await call("undo_change", { change_id: short });
    expect(u.err).toBe(false);
    expect(undone).toEqual([code]);
    expect((await store.listActions(ws.id, {}))[0].status).toBe("reverted");
  });

  it("refuses an expired id and a list whose codes changed meaning", async () => {
    const [code] = codesIn((await call("todays_jobs")).text);
    const id = confirmIn((await call("prepare_changes", { codes: [code] })).text)!;
    const w = (await store.getWorkspaceById(ws.id))!;
    w.mcpConfirm = { ...w.mcpConfirm!, at: new Date(Date.now() - 16 * 60_000).toISOString() };
    await store.saveWorkspace(w);
    expect((await call("make_changes", { confirm_id: id })).text).toMatch(/expired/);

    const id2 = confirmIn((await call("prepare_changes", { codes: [code] })).text)!;
    const w2 = (await store.getWorkspaceById(ws.id))!;
    w2.mcpConfirm = { ...w2.mcpConfirm!, keys: { [code]: `${code}:another keyword` } };
    await store.saveWorkspace(w2);
    const r = await call("make_changes", { confirm_id: id2 });
    expect(r.err).toBe(true);
    expect(r.text).toMatch(/refreshed/);
    expect(applied).toEqual([]);
  });

  it("no plan, free first look, or sign-in required: nothing can be prepared", async () => {
    const [code] = codesIn((await call("todays_jobs")).text);
    const w = (await store.getWorkspaceById(ws.id))!;
    w.signInRequired = true; await store.saveWorkspace(w);
    expect((await call("prepare_changes", { codes: [code] })).text).toMatch(/requires sign-in/);
    w.signInRequired = false; w.trialEndsAt = undefined; await store.saveWorkspace(w);
    const r = await call("prepare_changes", { codes: [code] });
    expect(r.err).toBe(true);
    expect(r.text).toMatch(/active Rocco|read-only/);
    expect(applied).toEqual([]);
  });

  it("codes that aren't one-tap jobs are explained, not prepared", async () => {
    const r = await call("prepare_changes", { codes: ["Z99"] });
    expect(r.err).toBe(true);
    expect(r.text).toMatch(/Not in today's jobs/);
  });
});
