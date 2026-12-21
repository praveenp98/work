import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { beforeEach, describe, expect, it } from "vitest";
import { HISTORY_DAILY_DAYS, HISTORY_FIRST_DAYS, ingestLog, loadLog, logExports, reportChange, reportEntry } from "./change-log";
import { MemoryStore } from "./store/memory";
import type { Workspace } from "./store/types";

const csv = (f: string) => Papa.parse<Record<string, unknown>>(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const ACCT = "a1";
const NOW = new Date("2026-12-18T08:00:00Z");
let store: MemoryStore, ws: Workspace;
beforeEach(() => {
  store = new MemoryStore();
  ws = { id: "ws1", amazon: { accounts: [{ id: ACCT, name: "Main US", country: "US", connectedAt: "2026-01-01" }] } } as unknown as Workspace;
});

describe("self-reported changes", () => {
  it("validates and fills the only account", () => {
    const e = reportEntry(ws, { area: "bid", entity: "keyword gym journal", to: "1.85", tool: "Helium 10", why: "rank" }, NOW);
    expect(e).toMatchObject({ accountId: ACCT, source: "reported", tool: "Helium 10", at: NOW.toISOString(), raw: { via: "connector" } });
  });
  it("refuses bad area, missing tool, secrets and old dates", () => {
    expect(reportEntry(ws, { area: "magic", entity: "x", tool: "t" }, NOW)).toHaveProperty("error");
    expect(reportEntry(ws, { area: "bid", entity: "x" }, NOW)).toHaveProperty("error");
    expect(reportEntry(ws, { area: "bid", entity: "x", tool: "t", why: "api_key=abc123" }, NOW)).toHaveProperty("error");
    expect(reportEntry(ws, { area: "bid", entity: "x", tool: "t", to: "sk-ant-abcdefghijkl" }, NOW)).toHaveProperty("error");
    expect(reportEntry(ws, { area: "bid", entity: "x", tool: "t", at: "2026-11-01T00:00:00Z" }, NOW)).toHaveProperty("error");
  });
  it("asks which account when there are two", () => {
    ws.amazon!.accounts.push({ id: "a2", name: "Client UK", country: "UK", connectedAt: "2026-01-01" });
    expect(reportEntry(ws, { area: "bid", entity: "x", tool: "t" }, NOW)).toMatchObject({ error: expect.stringContaining("Client UK") });
    expect(reportEntry(ws, { account: "client uk", area: "listing", entity: "SKU1 title", tool: "t" }, NOW)).toMatchObject({ accountId: "a2", raw: { field: "title" } });
  });
  it("the same report twice is one entry", async () => {
    const x = { area: "bid", entity: "gym", to: "1", tool: "t" };
    await reportChange(store, ws, x, NOW); await reportChange(store, ws, x, NOW);
    expect(await store.listLogEntries(ws.id)).toHaveLength(1);
  });
});

describe("the daily pull", () => {
  it("asks for a full year the first time, then 3 days", async () => {
    const asked: { table: string; from?: string }[] = [];
    const exp = async (p: { table: string }, _g: string[], r?: { from: string }) => { asked.push({ table: p.table, from: r?.from }); return new Map(); };
    const a = await logExports(exp as never, { adIds: [ACCT], ids: [ACCT], firstTime: () => true, now: NOW });
    expect(a.historyFrom).toBe(new Date(NOW.getTime() - HISTORY_FIRST_DAYS * 86_400_000).toISOString().slice(0, 10));
    const b = await logExports(exp as never, { adIds: [ACCT], ids: [ACCT], firstTime: () => false, now: NOW });
    expect(b.historyFrom).toBe(new Date(NOW.getTime() - HISTORY_DAILY_DAYS * 86_400_000).toISOString().slice(0, 10));
    expect(asked.map((x) => x.table).sort()).toEqual(["amazon_ads_entity_history", "amazon_ads_entity_history", "amazon_listings_with_cogs", "amazon_listings_with_cogs"]);
    asked.length = 0;
    await logExports(exp as never, { adIds: [], ids: [ACCT], firstTime: () => true, now: NOW });
    expect(asked.map((x) => x.table)).toEqual(["amazon_listings_with_cogs"]);
  });

  it("saves history, takes a baseline snapshot, then logs listing changes and matches reports", async () => {
    const history = csv("amazon-ads-entity-history.csv");
    const listings = csv("amazon-listings-snapshot.csv");
    const first = await ingestLog(store, ws.id, ACCT, { history, listings, names: new Map([["111", "Journal - Exact"]]) }, new Date("2026-12-17T06:00:00Z"));
    expect(first).toMatchObject({ history: 5, listings: 0 });
    expect(await store.listSnapshots(ws.id, { brand: `log:${ACCT}`, kind: "listings" })).toHaveLength(1);
    // Same pull again: nothing new, no new snapshot.
    await ingestLog(store, ws.id, ACCT, { history, listings }, new Date("2026-12-17T07:00:00Z"));
    expect(await store.listSnapshots(ws.id, { brand: `log:${ACCT}`, kind: "listings" })).toHaveLength(1);
    expect((await store.listLogEntries(ws.id)).length).toBe(5);

    await reportChange(store, ws, { area: "listing", entity: "HN-JOURNAL title", entityId: "HN-JOURNAL", to: "Gym Journal", tool: "Seller Central", who: "VA" }, new Date("2026-12-17T20:00:00Z"));
    const changed = listings.map((r) => (r.sku === "HN-JOURNAL" ? { ...r, item_name: "Gym Journal" } : r));
    const second = await ingestLog(store, ws.id, ACCT, { listings: changed }, NOW);
    expect(second.listings).toBe(1);
    expect(await store.listSnapshots(ws.id, { brand: `log:${ACCT}`, kind: "listings" })).toHaveLength(2);
    const stored = await store.listLogEntries(ws.id);
    const rep = stored.find((e) => e.source === "reported")!, snap = stored.find((e) => e.source === "snapshot_diff")!;
    expect(rep.matchId).toBe(snap.id);
    expect(snap.matchId).toBe(rep.id);

    const log = await loadLog(store, ws);
    const title = log.find((r) => r.raw?.field === "title")!;
    expect(title).toMatchObject({ source: "reported", tool: "Seller Central", confirmed: true, from: "Weightlifting Journal for Men and Women", observedId: snap.id });
    expect(log.filter((r) => r.outside)).toHaveLength(4); // the history rows nobody claimed (the rule one has a tool)
  });

  it("falls back to the 'Before Rocco' history until the daily one is in", async () => {
    ws.history = { [ACCT]: { at: "2026-12-01", changes: [{ at: "2026-11-20T10:00:00.000Z", kind: "budget", campaign: "Old", entity: "campaign", from: "10", to: "20" }] } } as never;
    const log = await loadLog(store, ws);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ source: "amazon_history", outside: true, campaign: "Old", entity: "Old" });
  });
});

describe("memory store log entries", () => {
  it("ignore keeps the first, merge updates", async () => {
    const e = { id: "x", workspaceId: "ws1", accountId: ACCT, at: "2026-12-17T00:00:00.000Z", area: "bid" as const, entity: "k", source: "reported" as const, tool: "a" };
    await store.saveLogEntries([e]);
    await store.saveLogEntries([{ ...e, tool: "b" }], "ignore");
    expect((await store.listLogEntries("ws1"))[0].tool).toBe("a");
    await store.saveLogEntries([{ ...e, matchId: "m" }], "merge");
    expect((await store.listLogEntries("ws1"))[0]).toMatchObject({ tool: "a", matchId: "m" });
    expect(await store.listLogEntries("ws1", { since: "2026-12-18" })).toHaveLength(0);
  });
});

describe("the extra feeds in the daily pull", () => {
  it("saves settings diffs, promotions, branded notices and A+ changes; the page shows history over a duplicate diff", async () => {
    const got = await ingestLog(store, ws.id, ACCT, {
      history: csv("amazon-ads-entity-history.csv"),
      extras: { campaigns: csv("amazon-ads-campaigns-history.csv"), adGroups: csv("amazon-ads-ad-groups-history.csv"), targets: csv("amazon-ads-targets-history.csv"), promos: csv("amazon-promotion-versions.csv"), branded: csv("amazon-branded-content-change.csv") },
      aplus: { prev: { at: "2026-12-11T08:00:00.000Z", keys: { B0TESTTEST: "k1" } }, next: { at: NOW.toISOString(), keys: { B0TESTTEST: "k2" } }, asins: ["B0TESTTEST"] },
    }, NOW);
    expect(got).toEqual({ history: 5, listings: 0, settings: 9, promos: 4, branded: 3, aplus: 1 });
    const rows = await loadLog(store, ws);
    expect(rows.some((r) => r.raw?.feed === "ads_settings" && r.entityId === "111" && r.area === "budget")).toBe(false);
    expect(rows.filter((r) => r.raw?.adProduct === "SPONSORED_DISPLAY")).toHaveLength(4);
    expect(rows.find((r) => r.area === "aplus")).toMatchObject({ entity: "B0TESTTEST A+ changed", outside: true });
    expect(rows.filter((r) => r.area === "promo")).toHaveLength(4);
    // Same pull again: nothing doubles.
    await ingestLog(store, ws.id, ACCT, { extras: { campaigns: csv("amazon-ads-campaigns-history.csv"), promos: csv("amazon-promotion-versions.csv") } }, NOW);
    expect((await loadLog(store, ws)).length).toBe(rows.length);
  });
  it("one bad feed never stops the others", async () => {
    const got = await ingestLog(store, ws.id, ACCT, { extras: { promos: [{ promotion_id: "X", version_number: "2", first_seen_at: "nope" }], branded: csv("amazon-branded-content-change.csv") } }, NOW);
    expect(got).toMatchObject({ promos: 0, branded: 3 });
  });
});
