import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { diffListings, snapRows } from "./log-diff";
import { historyEntries, metaText } from "./log-history";
import { matchEntries, mergeLog, roccoEntries, sameValue } from "./log-merge";
import type { LogEntry } from "./log-types";
import { alertsOf, atNight, cleanFilter, filterRows, groupRows, impactOf, isBig, sortRows, summarize, toCsv, toMarkdown, toolLabel, type AccountLite } from "./log-view";
import type { LogRow } from "./log-merge";
import { putBackPlan } from "../log-putback";

const csv = (f: string) => Papa.parse<Record<string, unknown>>(readFileSync(new URL(`../../fixtures/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const WS = "ws1", ACCT = "a1";
const ACCOUNTS: AccountLite[] = [{ id: ACCT, name: "Main US", country: "US" }, { id: "a2", name: "Client UK", country: "UK" }];
const names = new Map([["111", "Journal - Exact"]]);
const row = (x: Partial<LogRow>): LogRow => ({ id: x.id ?? Math.random().toString(36).slice(2), workspaceId: WS, accountId: ACCT, at: "2026-12-17T18:00:00.000Z", area: "bid", entity: "keyword", source: "amazon_history", confirmed: true, outside: true, ...x });

describe("Amazon's ads change history → log entries (fixtures/amazon-ads-entity-history.csv)", () => {
  const h = historyEntries(csv("amazon-ads-entity-history.csv"), { workspaceId: WS, accountId: ACCT, names });
  it("parses rows, drops duplicates and bad dates, newest first", () => {
    expect(h).toHaveLength(5);
    expect(h[0].at).toBe("2026-12-18T03:12:00.000Z");
    expect(h.map((e) => e.area)).toEqual(["budget", "bid", "state", "negative", "budget"]);
  });
  it("names campaigns and keywords, cleans values, keeps ids", () => {
    expect(h[0]).toMatchObject({ entity: "Journal - Exact", entityId: "111", campaign: "Journal - Exact", from: "25", to: "60", source: "amazon_history" });
    expect(h[1]).toMatchObject({ entity: "keyword “gym journal”", entityId: "555", from: "0.9", to: "1.85" });
    expect(h[0].tool).toBeUndefined();
  });
  it("marks Amazon budget rules as the tool", () => expect(h[4].tool).toBe("Amazon budget rule"));
  it("ids are stable across pulls", () => expect(historyEntries(csv("amazon-ads-entity-history.csv"), { workspaceId: WS, accountId: ACCT }).map((e) => e.id)).toEqual(h.map((e) => e.id)));
  it("metaText reads nested text and survives junk", () => {
    expect(metaText('{"a":{"targetingText":"asin=B0X"}}')).toBe("asin=B0X");
    expect(metaText("not json")).toBeUndefined();
  });
});

describe("daily listing snapshot diff (fixtures/amazon-listings-snapshot.csv)", () => {
  const base = { at: "2026-12-17T06:00:00.000Z", rows: snapRows(csv("amazon-listings-snapshot.csv")) };
  const ctx = { workspaceId: WS, accountId: ACCT };
  it("first snapshot is the baseline: nothing logged", () => expect(diffListings(undefined, base, ctx)).toEqual([]));
  it("active listings first, capped", () => {
    expect(Object.keys(base.rows)).toEqual(["HN-JOURNAL", "HN-PLANNER", "HN-OLD"]);
    expect(Object.keys(snapRows(csv("amazon-listings-snapshot.csv"), 2))).toEqual(["HN-JOURNAL", "HN-PLANNER"]);
  });
  it("logs title, bullets, search terms, description, price and status changes", () => {
    const rows = csv("amazon-listings-snapshot.csv").map((r) => r.sku === "HN-JOURNAL" ? { ...r, item_name: "Gym Journal", bullet_point_2: "Dated pages", generic_keyword: "gym log", product_description: "New text", listing_price_value: "24.99" } : r.sku === "HN-OLD" ? { ...r, listing_status: "Active" } : r);
    const next = { at: "2026-12-18T06:00:00.000Z", rows: snapRows([...rows, { sku: "HN-NEW", item_name: "New" }]) };
    const d = diffListings(base, next, ctx);
    expect(d.map((e) => `${e.entityId}:${e.raw?.field}`).sort()).toEqual(["HN-JOURNAL:bullets", "HN-JOURNAL:description", "HN-JOURNAL:keywords", "HN-JOURNAL:price", "HN-JOURNAL:title", "HN-OLD:status"]);
    const title = d.find((e) => e.raw?.field === "title")!;
    expect(title).toMatchObject({ area: "listing", from: "Weightlifting Journal for Men and Women", to: "Gym Journal", source: "snapshot_diff", at: next.at });
    expect(d.find((e) => e.raw?.field === "price")).toMatchObject({ area: "price", from: "19.99", to: "24.99" });
    expect(d.find((e) => e.raw?.field === "bullets")!.raw!.fromList).toEqual(["Track every set", "Undated pages"]);
    expect(diffListings(base, next, ctx).map((e) => e.id)).toEqual(d.map((e) => e.id));
  });
});

describe("merging what tools say with what Amazon recorded", () => {
  const obs: LogEntry = { id: "o1", workspaceId: WS, accountId: ACCT, at: "2026-12-17T16:30:00.000Z", area: "bid", entity: "keyword “gym journal”", entityId: "555", campaign: "Journal - Exact", from: "0.9", to: "1.85", source: "amazon_history" };
  it("sameValue: numbers with tolerance, long text by prefix", () => {
    expect(sameValue("1.85", "$1.85")).toBe(true);
    expect(sameValue("1.85", "1.95")).toBe(false);
    expect(sameValue("Gym journal for lifters and", "gym journal for lifters and athletes")).toBe(true);
  });
  it("a reported change matches Amazon's record within the window", () => {
    const rep: LogEntry = { id: "r1", workspaceId: WS, accountId: ACCT, at: "2026-12-17T14:00:00.000Z", area: "bid", entity: "gym journal", to: "1.85", source: "reported", tool: "Helium 10", why: "rank push" };
    const rows = mergeLog([obs, rep]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: "r1", tool: "Helium 10", entityId: "555", from: "0.9", confirmed: true, outside: false, observedId: "o1", matchId: "o1" });
  });
  it("no match outside the window or when values contradict: Amazon's row is outside Rocco", () => {
    const late: LogEntry = { id: "r2", workspaceId: WS, accountId: ACCT, at: "2026-12-17T03:00:00.000Z", area: "bid", entity: "gym journal", to: "1.85", source: "reported", tool: "X" };
    const wrong: LogEntry = { ...late, id: "r3", at: obs.at, to: "2.40" };
    expect(matchEntries([obs], [late, wrong]).size).toBe(0);
    const rows = mergeLog([obs, late]);
    expect(rows.find((r) => r.id === "o1")).toMatchObject({ outside: true, confirmed: true });
    expect(rows.find((r) => r.id === "r2")).toMatchObject({ confirmed: false, outside: false });
  });
  it("a listing claim matches the next day's snapshot, not the wrong field", () => {
    const snap: LogEntry = { id: "s1", workspaceId: WS, accountId: ACCT, at: "2026-12-18T06:00:00.000Z", area: "listing", entity: "HN-JOURNAL title", entityId: "HN-JOURNAL", from: "Old", to: "Gym Journal", source: "snapshot_diff", raw: { field: "title" } };
    const claim: LogEntry = { id: "c1", workspaceId: WS, accountId: ACCT, at: "2026-12-17T20:00:00.000Z", area: "listing", entity: "HN-JOURNAL title", entityId: "HN-JOURNAL", to: "Gym Journal", source: "reported", tool: "Seller Central", raw: { field: "title" } };
    expect(matchEntries([snap], [claim]).get("s1")).toBe("c1");
    expect(matchEntries([snap], [{ ...claim, raw: { field: "bullets" } }]).size).toBe(0);
  });
  it("Rocco's own changes come in as source rocco and match Amazon's record", () => {
    const actions = [{ id: "x1", code: "B1", brand: "Main US", accountId: ACCT, appliedAt: "2026-12-17T16:29:00.000Z", status: "applied", approvedBy: "Priya", proposal: { kind: "bid", target: "gym journal", campaign: "Journal - Exact", current: 0.9, proposed: 1.85, reason: "converts", ids: { keywordId: "555", campaignId: "111" } } }];
    const mine = roccoEntries({ workspaceId: WS, accounts: [{ id: ACCT, name: "Main US" }], actions: actions as never });
    expect(mine[0]).toMatchObject({ source: "rocco", tool: "Rocco", who: "Priya", result: "measuring", entityId: "555" });
    const rows = mergeLog([obs, ...mine]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ source: "rocco", confirmed: true, outside: false });
  });
});

describe("the view: filters, sorts, alerts, summary, downloads", () => {
  const rows: LogRow[] = [
    row({ id: "1", area: "budget", entity: "Journal - Exact", campaign: "Journal - Exact", entityId: "111", from: "25", to: "60", at: "2026-12-18T10:12:00.000Z", raw: { entityType: "CAMPAIGN" } }), // 2:12 am in LA
    row({ id: "2", area: "bid", entity: "keyword “gym”", campaign: "Journal - Exact", from: "1", to: "1.1", at: "2026-12-17T20:00:00.000Z", source: "rocco", tool: "Rocco", outside: false, who: "Priya" }),
    row({ id: "3", accountId: "a2", area: "listing", entity: "SKU1 title", entityId: "SKU1", from: "Old", to: "New", source: "snapshot_diff", at: "2026-12-18T06:00:00.000Z", raw: { field: "title" } }),
    row({ id: "4", area: "bid", entity: "keyword “=cmd”", from: "0.5", to: "1.2", at: "2026-12-16T18:00:00.000Z", source: "reported", tool: "Helium 10", outside: false, confirmed: false, why: 'say "hi", ok' }),
  ];
  it("night uses the marketplace time zone; snapshots are never night", () => {
    expect(atNight(rows[0], "US")).toBe(true);
    expect(atNight(rows[0], "IN")).toBe(false);
    expect(atNight(rows[2], "UK")).toBe(false);
  });
  it("isBig: budget ×2, bid ×2, title", () => expect(rows.map(isBig)).toEqual([true, false, true, true]));
  it("filters", () => {
    const f = (x: Record<string, unknown>) => filterRows(rows, cleanFilter(x), ACCOUNTS).map((r) => r.id);
    expect(f({ source: "outside" })).toEqual(["1", "3"]);
    expect(f({ market: "uk" })).toEqual(["3"]);
    expect(f({ tool: "helium 10" })).toEqual(["4"]);
    expect(f({ night: "1" })).toEqual(["1"]);
    expect(f({ big: "1", area: "bid" })).toEqual(["4"]);
    expect(f({ from: "2026-12-17", to: "2026-12-17" })).toEqual(["2"]);
    expect(f({ q: "priya" })).toEqual(["2"]);
    expect(f({ who: "pri", area: "nope" })).toEqual(["2"]);
  });
  it("sorts and groups", () => {
    expect(sortRows(rows, "old").map((r) => r.id)).toEqual(["4", "2", "3", "1"]);
    expect(sortRows(rows, "big")[0].id).toBe("1");
    expect(sortRows(rows, "busy").slice(0, 2).map((r) => r.id).sort()).toEqual(["1", "2"]);
    expect(groupRows(rows, "account", ACCOUNTS).map((g) => g.label)).toEqual(["Main US", "Client UK"]);
    expect(groupRows(rows, "tool", ACCOUNTS).map((g) => g.key)).toContain("Helium 10 (reported)");
  });
  it("alerts: budget at night, title outside Rocco, bid doubled", () => {
    const a = alertsOf(rows, ACCOUNTS, { now: new Date("2026-12-19T00:00:00Z") });
    expect(a.map((x) => x.kind)).toEqual(["budget", "title", "bid"]);
    expect(a[0].text).toMatch(/raised 140% \(25 → 60\) at 2:12 AM, tool unknown/);
  });
  it("summary per account", () => {
    const s = summarize(rows, ACCOUNTS, { now: new Date("2026-12-19T00:00:00Z"), days: 7 });
    const main = s.accounts.find((x) => x.accountId === ACCT)!;
    expect(main).toMatchObject({ total: 3, outside: 1, rocco: 1, reported: 1, alerts: 2 });
    expect(main.byTool).toEqual({ "Outside Rocco": 1, Rocco: 1, "Helium 10": 1 });
  });
  it("impact needs both windows complete", () => {
    const daily: Record<string, { s: number; as: number; asa: number }> = {};
    for (let d = 1; d <= 20; d++) daily[`2026-12-${String(d).padStart(2, "0")}`] = { s: d < 10 ? 100 : 70, as: 20, asa: d < 10 ? 100 : 70 };
    const i = impactOf("2026-12-10T05:00:00Z", daily as never)!;
    expect(i.salesPct).toBeCloseTo(-0.3);
    expect(impactOf("2026-12-18T05:00:00Z", daily as never)).toBeNull();
  });
  it("CSV escapes quotes and formula starts; Markdown is one line per change", () => {
    const c = toCsv(rows, ACCOUNTS);
    expect(c.split("\n")[0]).toBe("at,account,marketplace,area,entity,entity_id,campaign,from,to,source,tool,who,why,result,seen_in_amazon_data,seen_from");
    expect(c).toContain('"say ""hi"", ok"');
    expect(c).not.toMatch(/,=cmd/);
    const md = toMarkdown(rows, ACCOUNTS, { now: new Date("2026-12-19T00:00:00Z") });
    expect(md).toContain("## 2026-12-18");
    expect(md).toContain("by Outside Rocco · tool unknown");
    expect(toolLabel(rows[3])).toBe("Helium 10 (reported)");
  });
});

describe("Put it back builds a plan, never a write", () => {
  it("budget, campaign state, bid, price, title, bullets", () => {
    const b = putBackPlan(row({ area: "budget", entityId: "111", from: "25", to: "60", observedId: "o", raw: { entityType: "CAMPAIGN" } }), "US");
    expect(b).toMatchObject({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE" });
    expect(JSON.stringify((b as { details: unknown }).details)).toContain('"value":25');
    expect(putBackPlan(row({ area: "state", entityId: "111", from: "ENABLED", to: "PAUSED", observedId: "o", raw: { entityType: "CAMPAIGN" } }), "US")).toMatchObject({ details: { campaigns: [{ campaignId: "111", state: "ENABLED" }] } });
    expect(putBackPlan(row({ area: "bid", entityId: "555", from: "0.9", to: "1.85", observedId: "o", raw: { entityType: "KEYWORD" } }), "US")).toMatchObject({ type: "AMAZON_ADS_TARGETS_UPDATE", details: { targets: [{ targetId: "555", bid: 0.9 }] } });
    expect(putBackPlan(row({ area: "price", entityId: "SKU1", from: "19.99", to: "24.99", observedId: "o", source: "snapshot_diff", raw: { field: "price" } }), "US")).toMatchObject({ type: "AMAZON_LISTINGS_PRICING_UPDATE" });
    expect(putBackPlan(row({ area: "listing", entityId: "SKU1", from: "Old title", to: "New", observedId: "o", source: "snapshot_diff", raw: { field: "title" } }), "US")).toMatchObject({ type: "AMAZON_LISTINGS_UPDATE" });
    expect(putBackPlan(row({ area: "listing", entityId: "SKU1", observedId: "o", source: "snapshot_diff", raw: { field: "bullets", fromList: ["a", "b"] } }), "US")).toMatchObject({ type: "AMAZON_LISTINGS_UPDATE" });
  });
  it("refuses Rocco's own changes, unseen changes and unknown old values", () => {
    expect(putBackPlan(row({ source: "rocco", observedId: "o" }), "US")).toHaveProperty("error");
    expect(putBackPlan(row({ area: "budget", entityId: "111", from: "25", raw: { entityType: "CAMPAIGN" } }), "US")).toHaveProperty("error");
    expect(putBackPlan(row({ area: "budget", entityId: "111", observedId: "o", raw: { entityType: "CAMPAIGN" } }), "US")).toHaveProperty("error");
    expect(putBackPlan(row({ area: "negative", observedId: "o" }), "US")).toHaveProperty("error");
  });
});
