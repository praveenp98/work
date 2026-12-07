import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAction, getAccount } from "./datadoe";
import { ddFetch } from "./datadoe-sync";
import { AGENT_UA } from "./amazon/agent";
import { capCheck, HARD_CAPS } from "./amazon/caps";
import { withAmazon } from "./amazon/guard";
import { activeStops, createStop, liftStop, resetStopCache, STOP_CACHE_MS, stoppedFor } from "./amazon/stops";
import { isReadType } from "./amazon/gateway";
import { applyMany } from "./apply";
import { uniqueAccountName } from "./accounts";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import type { Proposal } from "./rules/types";

const A = "11111111-1111-1111-1111-111111111111"; // org 1's account
const B = "22222222-2222-2222-2222-222222222222"; // org 2's account
const org1 = { id: "org-1", amazon: { accounts: [{ id: A, name: "Acme", country: "US", connectedAt: "2026-01-01" }] } };
const person = { by: "person" as const, who: "Sam" };

let store: MemoryStore;
let calls: { url: string; headers: Headers; body?: Record<string, unknown> }[];
beforeEach(() => {
  store = new MemoryStore();
  setStoreForTests(store);
  resetStopCache();
  calls = [];
  vi.stubEnv("DATADOE_API_KEY", "k");
  vi.stubGlobal("fetch", vi.fn(async (u: string, init: RequestInit = {}) => {
    calls.push({ url: String(u), headers: new Headers(init.headers), body: init.body ? JSON.parse(String(init.body)) : undefined });
    if (String(u).includes("/util/sellers-and-vendors/")) return Response.json({ id: A, name: "Acme", accountType: "SELLER", marketplaceCountryCode: "US", rowCount: 0, sellerCentralConnection: null, amazonAdsConnection: null });
    return Response.json({ id: "act-1", status: "PENDING" });
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const bid = (o: Partial<Proposal> = {}): Proposal => ({ code: "B1", kind: "bid", campaign: "C", adGroup: "G", target: "shoes", current: 1, proposed: 0.85, reason: "r", valueMonthly: 10, ids: { keywordId: "k1" }, undo: "u", ...o } as Proposal);

describe("one gateway for every Amazon write", () => {
  it("no other file posts to DataDoe's Actions endpoint or holds the API key header", () => {
    const root = path.join(__dirname, "..");
    const files: string[] = [];
    const walk = (d: string) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (["node_modules", ".next", ".git"].includes(f.name)) continue; const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.tsx?$/.test(f.name) && !/\.test\.tsx?$/.test(f.name)) files.push(p); } };
    walk(path.join(root, "lib")); walk(path.join(root, "app"));
    const allowed = new Set(["lib/datadoe.ts", "lib/datadoe-sync.ts"]);
    const bad = files.map((f) => path.relative(root, f)).filter((f) => !allowed.has(f)).filter((f) => { const s = fs.readFileSync(path.join(root, f), "utf8"); return /datadoe-api-key/.test(s) || /`\$\{[^}]*\}\/actions`/.test(s); });
    expect(bad).toEqual([]);
  });

  it("refuses a live write with no approval, and sends nothing", async () => {
    const r = await runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] });
    expect(r).toMatchObject({ ok: false, refused: true });
    expect(calls).toHaveLength(0);
  });

  it("a dry run or a read needs no approval", async () => {
    expect((await runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] }, { dryRun: true })).ok).toBe(true);
    expect((await runAction(A, "AMAZON_ADS_TARGETS_FIND", {})).ok).toBe(true);
    expect(isReadType("AMAZON_LISTINGS_UPDATE_VERIFY")).toBe(true);
    expect(isReadType("SOMETHING_NEW_UPDATE")).toBe(false); // unknown = write (safe default)
  });

  it("refuses an account that belongs to another organisation (no cross-account access), even approved", async () => {
    const r = await withAmazon(store, org1, person, () => runAction(B, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] }));
    expect(r).toMatchObject({ ok: false, refused: true });
    const read = await withAmazon(store, org1, person, () => runAction(B, "AMAZON_ADS_TARGETS_FIND", {}));
    expect(read.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("an approved write goes out and is logged with old and new values, approver and a 7-day measure date", async () => {
    const r = await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{ targetId: "k1", bid: 0.85 }] }, { previous: [{ from: 1, to: 0.85 }], code: "B1" }));
    expect(r.ok).toBe(true);
    const [w] = await store.listWrites("org-1");
    expect(w).toMatchObject({ accountId: A, type: "AMAZON_ADS_TARGETS_UPDATE", items: 1, ok: true, actionId: "act-1", approval: person, previous: [{ from: 1, to: 0.85 }], code: "B1" });
    expect(new Date(w.measureAt).getTime() - new Date(w.at).getTime()).toBe(7 * 86_400_000);
  });

  it("a paused account gets no changes", async () => {
    const paused = { ...org1, amazon: { accounts: [{ ...org1.amazon.accounts[0], pausedAt: "2026-12-07" }] } };
    const r = await withAmazon(store, paused, person, () => runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] }));
    expect(r).toMatchObject({ ok: false, refused: true });
    expect(r.error).toMatch(/paused/);
  });

  it("listing and A+ writes need a person, never an auto-approve rule", async () => {
    const rule = { by: "rule" as const, ruleId: "r1", rule: "Small bid cuts" };
    expect((await withAmazon(store, org1, rule, () => runAction(A, "AMAZON_LISTINGS_UPDATE", {}))).ok).toBe(false);
    expect((await withAmazon(store, org1, rule, () => runAction(A, "AMAZON_APLUS_CONTENT_PUBLISH", {}))).ok).toBe(false);
    expect((await withAmazon(store, org1, person, () => runAction(A, "AMAZON_LISTINGS_UPDATE", {}))).ok).toBe(true);
  });

  it("caps changes per account per day on the server", async () => {
    const many = { targets: Array.from({ length: 100 }, () => ({})) };
    for (let i = 0; i < 3; i++) expect((await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_UPDATE", many))).ok).toBe(true);
    const r = await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] }));
    expect(r.error).toMatch(String(HARD_CAPS.changesPerAccountPerDay));
  });
});

describe("hard caps", () => {
  it("bids move at most 20% a step; budgets rise at most +100% or +$200; prices 30%", () => {
    expect(capCheck(bid())).toBeNull();
    expect(capCheck(bid({ proposed: 0.7 }))).toMatch(/hard cap/);
    expect(capCheck(bid({ current: 0.07, proposed: 0.09 }))).toBeNull(); // a cent of rounding on small bids
    expect(capCheck({ kind: "budget", current: 20, proposed: 40 })).toBeNull();
    expect(capCheck({ kind: "budget", current: 20, proposed: 41 })).toMatch(/hard cap/);
    expect(capCheck({ kind: "budget", current: 500, proposed: 701 })).toMatch(/\$700/);
    expect(capCheck({ kind: "price", current: 10, proposed: 6 })).toMatch(/hard cap/);
  });
  it("a job over the cap is refused before it reaches Amazon, even when approved", async () => {
    const [out] = await withAmazon(store, org1, person, () => applyMany(A, [bid({ proposed: 0.5 })], "k"));
    expect(out).toMatchObject({ status: "failed" });
    expect(calls).toHaveLength(0);
  });
});

describe("global stop (Amazon asks us to stop)", () => {
  it("stops reads and writes for everyone, one organisation, or one account; a lift restores access", async () => {
    const all = await createStop(store, { scope: "all", reason: "Amazon asked", by: "Praveen" });
    expect((await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_FIND", {}))).stopped).toBe(true);
    await expect(getAccount(A)).rejects.toThrow(/stopped/);
    await expect(ddFetch(`https://api.datadoe.com/api/v1/exports/sources?sellerOrVendorIds=${A}`)).rejects.toThrow(/stopped/);
    expect(calls).toHaveLength(0);
    await liftStop(store, all.id, "Praveen");
    expect((await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_FIND", {}))).ok).toBe(true);

    await createStop(store, { scope: "org", target: "org-1", reason: "x", by: "p" });
    expect((await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_FIND", {}))).ok).toBe(false);
    const org2 = { id: "org-2", amazon: { accounts: [{ id: B, name: "Beta", country: "US", connectedAt: "2026-01-01" }] } };
    expect((await withAmazon(store, org2, person, () => runAction(B, "AMAZON_ADS_TARGETS_FIND", {}))).ok).toBe(true);

    await createStop(store, { scope: "account", target: B, reason: "x", by: "p" });
    expect((await runAction(B, "AMAZON_ADS_TARGETS_FIND", {})).ok).toBe(false); // no guard needed: the account itself is stopped
  });

  it("every server instance sees a new stop within one minute (cache ≤ 30 s)", async () => {
    expect(STOP_CACHE_MS).toBeLessThanOrEqual(30_000);
    const t0 = Date.now();
    expect(await activeStops(store, t0)).toHaveLength(0); // this "instance" caches "no stops"
    await store.saveStop({ id: "s1", scope: "all", target: "*", reason: "r", requestedBy: "p", createdAt: new Date().toISOString() }); // made on another instance
    expect(await activeStops(store, t0 + 1000)).toHaveLength(0); // still the cached list
    expect(await activeStops(store, t0 + STOP_CACHE_MS + 1)).toHaveLength(1); // picked up well inside a minute
  });

  it("stoppedFor matches scope exactly", () => {
    const s = (scope: "all" | "org" | "account", target: string) => ({ id: "x", scope, target, reason: "", requestedBy: "", createdAt: "" });
    expect(stoppedFor([s("org", "org-1")], { workspaceId: "org-2", accountIds: [B] })).toBeNull();
    expect(stoppedFor([s("account", A)], { workspaceId: "org-2", accountIds: [B] })).toBeNull();
    expect(stoppedFor([{ ...s("all", "*"), liftedAt: "now" }], {})).toBeNull();
  });
});

describe("self-identification", () => {
  it("every DataDoe call says it's Rocco, an automated agent", async () => {
    await withAmazon(store, org1, person, () => runAction(A, "AMAZON_ADS_TARGETS_UPDATE", { targets: [{}] }));
    await runAction(A, "AMAZON_ADS_TARGETS_FIND", {});
    await getAccount(A);
    await ddFetch(`https://api.datadoe.com/api/v1/exports/sources?sellerOrVendorIds=${A}`);
    expect(calls.length).toBe(4);
    for (const c of calls) {
      expect(c.headers.get("user-agent")).toBe(AGENT_UA);
      expect(c.headers.get("x-rocco-agent")).toMatch(/automated/);
    }
  });
});

describe("account names are unique inside a team (change log keys)", () => {
  it("the same brand in two marketplaces gets its marketplace added", () => {
    const accts = [{ id: "1", name: "Habit Nest" }];
    expect(uniqueAccountName(accts, "2", "Habit Nest", "GB")).toBe("Habit Nest (GB)");
    expect(uniqueAccountName([...accts, { id: "2", name: "Habit Nest (GB)" }], "3", "habit nest", "GB")).toBe("habit nest (GB) 2");
    expect(uniqueAccountName(accts, "1", "Habit Nest", "US")).toBe("Habit Nest"); // reconnect keeps its own name
  });
});
