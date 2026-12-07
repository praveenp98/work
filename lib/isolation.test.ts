import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./store/memory";
import { setStoreForTests } from "./store";
import type { Action, Run, Snapshot, Workspace } from "./store/types";
import type { Proposal } from "./rules/types";
import { buildBrief } from "./workspace";
import { forAccount } from "./memory";

/**
 * Cross-account isolation (Amazon Agent Policy + agency trust): one account's data, bids, search terms and products
 * never appear in another account's view, prompt or report. Two organisations, and two accounts inside one
 * organisation, each with a unique marker string; every output is checked for the other's marker.
 */
const MARK_A = "ZEBRA-ALPHA-KEYWORD", MARK_B = "QUOKKA-BRAVO-KEYWORD", MARK_C = "OTHER-ORG-SECRET";

const prop = (code: string, target: string): Proposal => ({ code, kind: "negative", campaign: `${target} campaign`, adGroup: "g", target, reason: `${target} wastes money`, valueMonthly: 50, undo: "u" });
const action = (ws: string, brand: string, target: string): Action => ({ id: `${brand}-${target}`, workspaceId: ws, brand, runId: `run-${brand}`, code: "N1", proposal: prop("N1", target), appliedAt: new Date().toISOString(), followUpAt: new Date().toISOString(), status: "worked", result: { checkedAt: new Date().toISOString(), status: "worked", summary: `${target} result`, savedEstimate: 40, basis: "measured" } });

let store: MemoryStore;
let agency: Workspace, other: Workspace;

beforeEach(async () => {
  store = new MemoryStore();
  setStoreForTests(store);
  agency = await store.createWorkspace("h1");
  other = await store.createWorkspace("h2");
  agency.licensed = true;
  agency.amazon = { accounts: [{ id: "acct-a", name: "Client A", country: "US", connectedAt: "2026-01-01" }, { id: "acct-b", name: "Client B", country: "US", connectedAt: "2026-01-01" }] };
  agency.brands = { "Client A": {}, "Client B": {} };
  agency.skips = [{ code: "N2", kind: "negative", target: MARK_B, value: 1, at: new Date().toISOString(), brand: "Client B", note: MARK_B }];
  other.licensed = true;
  other.amazon = { accounts: [{ id: "acct-c", name: "Client A", country: "US", connectedAt: "2026-01-01" }] }; // same NAME as the agency's client, other org
  other.brands = { "Client A": {} };
  await store.saveWorkspace(agency); await store.saveWorkspace(other);
  const now = new Date().toISOString();
  const run = (ws: string, brand: string, t: string): Run => ({ id: `run-${ws}-${brand}`, workspaceId: ws, brand, kind: "sp_search_term", createdAt: now, proposals: [prop("N1", t)] });
  await store.addRun(run(agency.id, "Client A", MARK_A));
  await store.addRun(run(agency.id, "Client B", MARK_B));
  await store.addRun(run(other.id, "Client A", MARK_C));
  await store.addActions([action(agency.id, "Client A", MARK_A), action(agency.id, "Client B", MARK_B), action(other.id, "Client A", MARK_C)]);
  const snap = (ws: string, brand: string, t: string): Snapshot => ({ id: `${ws}-${brand}`, workspaceId: ws, brand, kind: "sp_search_term", createdAt: now, headline: `${t} headline`, stats: { spend: 100, sales: 300, topTerm: t }, extra: { terms: [{ term: t } as never] } });
  await store.addSnapshot(snap(agency.id, "Client A", MARK_A));
  await store.addSnapshot(snap(agency.id, "Client B", MARK_B));
  await store.addSnapshot(snap(other.id, "Client A", MARK_C));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

describe("between organisations", () => {
  it("store reads never cross organisations, even with the same account name", async () => {
    const dump = JSON.stringify([await store.listActions(agency.id), await store.listRuns(agency.id), await store.listSnapshots(agency.id), await store.listActions(agency.id, { brand: "Client A" })]);
    expect(dump).not.toContain(MARK_C);
    expect(JSON.stringify(await store.listActions(other.id))).not.toContain(MARK_A);
  });
  it("the daily brief of one organisation holds none of the other's data", async () => {
    expect(JSON.stringify(await buildBrief(store, agency))).not.toContain(MARK_C);
    const b = JSON.stringify(await buildBrief(store, other));
    expect(b).not.toContain(MARK_A);
    expect(b).not.toContain(MARK_B);
  });
  it("benchmarks from other teams are numbers only: no names, keywords or text", async () => {
    const peers = await store.peerStats("sp_search_term", agency.id);
    expect(peers.length).toBe(1);
    expect(JSON.stringify(peers)).not.toContain(MARK_C);
    for (const p of peers) for (const v of Object.values(p)) expect(typeof v).toBe("number");
  });
});

describe("between accounts of one organisation (agency clients)", () => {
  it("Ask Rocco's prompt for client A has none of client B's changes, skips or numbers", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "k");
    const seen: string[] = [];
    vi.doMock("./brain", async (orig) => ({ ...(await orig<typeof import("./brain")>()), askRocco: vi.fn(async (o: { context: string; question: string }) => { seen.push(o.context + o.question); return "ok"; }) }));
    const { askAccount } = await import("./manager");
    await askAccount(store, (await store.getWorkspaceById(agency.id))!, "how am I doing?", "Client A");
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain(MARK_A);
    expect(seen[0]).not.toContain(MARK_B);
    expect(seen[0]).not.toContain(MARK_C);
  });
  it("memory and skips are per account (older skips without an account only count for one-account teams)", () => {
    const items = [{ brand: "Client A", x: 1 }, { brand: "Client B", x: 2 }, { x: 3 }];
    expect(forAccount(items, "Client A", 2).map((i) => i.x)).toEqual([1]);
    expect(forAccount(items, "Client A", 1).map((i) => i.x)).toEqual([1, 3]);
  });
  it("the brief keeps each client's open jobs under its own account", async () => {
    const b = await buildBrief(store, agency);
    const a = b.perBrand.find((x) => x.brand === "Client A")!;
    expect(JSON.stringify(a.open)).toContain(MARK_A);
    expect(JSON.stringify(a.open)).not.toContain(MARK_B);
  });
  it("a YES by text approves the job in the account it belongs to, not the first account", async () => {
    const src = (await import("node:fs")).readFileSync(require.resolve("./text/handler.ts"), "utf8");
    expect(src).toMatch(/accounts\?\.find\(\(a\) => a\.name === brand\)/);
    expect(src).not.toMatch(/const account = ws\.amazon\?\.accounts\?\.\[0\];/);
  });
});
