import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { aplusKeys, brandedEntries, brandFields, diffAplus, promoEntries } from "./log-feeds";
import { historyEntries } from "./log-history";
import { dedupeObserved, matchScore, mergeLog } from "./log-merge";
import { budgetOf, placementsOf, settingsEntries } from "./log-settings";
import type { LogEntry } from "./log-types";
import { putBackPlan } from "../log-putback";
import { aplusAsins, extrasDue, logExports, readAplus } from "../change-log";

const csv = (f: string) => Papa.parse<Record<string, unknown>>(readFileSync(new URL(`../../fixtures/${f}`, import.meta.url), "utf8"), { header: true, skipEmptyLines: true }).data;
const ctx = { workspaceId: "ws1", accountId: "a1" };

describe("ads settings history → what changed between two observations", () => {
  const e = settingsEntries({ campaigns: csv("amazon-ads-campaigns-history.csv"), adGroups: csv("amazon-ads-ad-groups-history.csv"), targets: csv("amazon-ads-targets-history.csv") }, ctx);
  const find = (id: string, field: string) => e.find((x) => x.entityId === id && x.raw?.field === field);
  it("reads budgets and placements defensively", () => {
    expect(budgetOf('{"budget":{"budgetValue":{"monetaryBudgetValue":{"monetaryBudget":{"value":25}}}}}')).toBe(25);
    expect(budgetOf("40")).toBe(40);
    expect(budgetOf("")).toBeUndefined();
    expect(placementsOf('[{"placement":"PLACEMENT_TOP","percentage":50}]')).toBe("top 50% · product 0% · rest 0%");
  });
  it("Sponsored Products campaign: budget and placement, seen between the two observations", () => {
    expect(find("111", "budget")).toMatchObject({ area: "budget", from: "25", to: "60", at: "2026-12-18T05:00:00.000Z", source: "snapshot_diff", raw: { feed: "ads_settings", adProduct: "SPONSORED_PRODUCTS", entityType: "CAMPAIGN", seenFrom: "2026-12-16T05:00:00.000Z" } });
    expect(find("111", "placement")).toMatchObject({ area: "placement", from: "top 20% · product 0% · rest 0%", to: "top 50% · product 0% · rest 0%" });
  });
  it("Sponsored Display: campaign state + budget, ad group default bid, product target bid", () => {
    expect(find("777", "state")).toMatchObject({ from: "ENABLED", to: "PAUSED", raw: { adProduct: "SPONSORED_DISPLAY" } });
    expect(find("777", "budget")).toMatchObject({ from: "15", to: "30" });
    expect(find("71", "bid")).toMatchObject({ entity: "ad group “Views 30d”", from: "0.75", to: "1.1", campaign: "Retarget - Views" });
    expect(find("901", "bid")).toMatchObject({ entity: "product target B0COMPET01", from: "0.6", to: "0.95", raw: { entityType: "TARGET" } });
  });
  it("keywords: bid and on/off, with campaign names; renames; a repeated observation adds nothing", () => {
    expect(find("555", "bid")).toMatchObject({ entity: "keyword “gym journal” (exact)", from: "0.9", to: "1.85", campaign: "Journal - Exact", raw: { entityType: "KEYWORD" } });
    expect(find("556", "state")).toMatchObject({ area: "state", from: "ENABLED", to: "PAUSED" });
    expect(find("888", "name")).toMatchObject({ area: "campaign", from: "Brand - Video", to: "Brand - Video 2" });
    expect(e).toHaveLength(9);
    expect(new Set(e.map((x) => x.id)).size).toBe(e.length);
  });
  it("the same rows read again give the same ids (overlapping reads never double)", () => {
    const again = settingsEntries({ campaigns: csv("amazon-ads-campaigns-history.csv") }, ctx);
    expect(again.every((x) => e.some((y) => y.id === x.id))).toBe(true);
  });
  it("Amazon's change history wins over a settings diff of the same change; Sponsored Display stays", () => {
    const hist = historyEntries(csv("amazon-ads-entity-history.csv"), { ...ctx, names: new Map() });
    const kept = dedupeObserved([...hist, ...e]);
    expect(kept.some((x) => x.raw?.feed === "ads_settings" && x.entityId === "111" && x.raw?.field === "budget")).toBe(false);
    expect(kept.some((x) => x.raw?.feed === "ads_settings" && x.entityId === "555" && x.raw?.field === "bid")).toBe(false);
    expect(kept.filter((x) => x.raw?.adProduct === "SPONSORED_DISPLAY")).toHaveLength(4);
    expect(kept.filter((x) => x.source === "amazon_history")).toHaveLength(hist.length);
  });
  it("a report inside the seen-between window matches the diff; one before it doesn't", () => {
    const d = find("777", "budget")!;
    const claim = (at: string): LogEntry => ({ id: `c${at}`, ...ctx, at, area: "budget", entity: "Retarget - Views", entityId: "777", to: "30", source: "reported", tool: "Amazon Ads MCP" });
    expect(matchScore(d, claim("2026-12-17T01:00:00.000Z"))).toBeGreaterThan(0);
    expect(matchScore(d, claim("2026-12-15T01:00:00.000Z"))).toBe(0);
    const rows = mergeLog([d, claim("2026-12-17T01:00:00.000Z")]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tool: "Amazon Ads MCP", confirmed: true });
  });
  it("put back: Sponsored Products settings diffs only", () => {
    const row = (x: LogEntry) => ({ ...x, confirmed: true, outside: true, observedId: x.id });
    expect(putBackPlan(row(find("777", "budget")!), "US")).toMatchObject({ error: expect.stringContaining("Sponsored Display") });
    expect(putBackPlan(row(find("888", "name")!), "US")).toMatchObject({ error: expect.stringContaining("Sponsored Brands") });
    expect(putBackPlan(row(find("111", "budget")!), "US")).toMatchObject({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE" });
    expect(putBackPlan(row(find("111", "placement")!), "US")).toHaveProperty("error");
  });
});

describe("promotion versions → coupon and promotion changes", () => {
  const p = promoEntries(csv("amazon-promotion-versions.csv"), ctx);
  it("the seed version is the starting point; each new version is a change with only what changed", () => {
    const p1 = p.filter((x) => x.entityId === "P1");
    expect(p1).toHaveLength(2);
    expect(p1[1]).toMatchObject({ area: "promo", from: "15% off", to: "20% off", at: "2026-12-17T08:00:00.000Z", source: "snapshot_diff", entity: "coupon “Holiday 15% off”" });
    expect(p1[0]).toMatchObject({ from: "2026-12-01 to 2026-12-31, budget USD 500", to: "2026-12-01 to 2027-01-07, budget USD 800", at: "2026-12-19T09:30:00.000Z" });
  });
  it("a first polled version is a new promotion; a version whose earlier one wasn't loaded has no 'from'", () => {
    expect(p.find((x) => x.entityId === "P2")).toMatchObject({ entity: "prime exclusive discount “New year deal” created", to: expect.stringContaining("USD 5 off") });
    const p3 = p.find((x) => x.entityId === "P3")!;
    expect(p3.from).toBeUndefined();
    expect(p3.raw).toMatchObject({ earlierVersionNotLoaded: true });
  });
  it("same rows → same ids", () => expect(promoEntries(csv("amazon-promotion-versions.csv"), ctx).map((x) => x.id)).toEqual(p.map((x) => x.id)));
  it("a reported promotion change matches", () => {
    const claim: LogEntry = { id: "c", ...ctx, at: "2026-12-17T07:30:00.000Z", area: "promo", entity: "holiday coupon", source: "reported", tool: "Seller Central" };
    expect(matchScore(p.find((x) => x.raw?.version === 2)!, claim)).toBeGreaterThan(0);
  });
});

describe("branded content notices → title / bullets / description / images", () => {
  it("reads attribute names as a JSON list or plain text", () => {
    expect(brandFields('["item_name","bullet_point"]')).toEqual(["title", "bullets"]);
    expect(brandFields("main_product_image_locator, swatch_product_image_locator")).toEqual(["images"]);
    expect(brandFields("product_description;something_else")).toEqual(["description"]);
    expect(brandFields("")).toEqual([]);
  });
  const b = brandedEntries(csv("amazon-branded-content-change.csv"), ctx);
  it("one entry per field changed, duplicates and bad dates dropped", () => {
    expect(b).toHaveLength(3);
    expect(b.find((x) => x.raw?.field === "images")).toMatchObject({ area: "images", entity: "B0HABIT002 images", source: "amazon_history" });
    expect(b.filter((x) => x.entityId === "B0HABIT001").map((x) => x.raw?.field).sort()).toEqual(["bullets", "title"]);
  });
  it("a listing snapshot diff of the same field keeps the row and takes the notice's exact time", () => {
    const snap: LogEntry = { id: "d1", ...ctx, at: "2026-12-18T06:00:00.000Z", area: "listing", entity: "HN-JOURNAL title", entityId: "HN-JOURNAL", from: "Old", to: "New", source: "snapshot_diff", raw: { field: "title", asin: "B0HABIT001", prevAt: "2026-12-17T06:00:00.000Z" } };
    const kept = dedupeObserved([snap, ...b]);
    expect(kept).toHaveLength(3);
    expect(kept.find((x) => x.id === "d1")?.raw?.changedAt).toBe("2026-12-18T02:10:00.000Z");
    expect(putBackPlan({ ...b[0], confirmed: true, outside: true, observedId: b[0].id }, "US")).toHaveProperty("error");
  });
});

describe("weekly A+ read", () => {
  it("reads the live document key per ASIN; an unknown shape is null (never 'removed')", () => {
    expect(aplusKeys({ records: [{ asin: "B0TESTTEST", contentReferenceKey: "k1" }, { asinSet: ["B0PLANNER1"], contentReferenceKey: "k2" }] })).toEqual({ B0TESTTEST: "k1", B0PLANNER1: "k2" });
    expect(aplusKeys(JSON.stringify({ items: [] }))).toEqual({});
    expect(aplusKeys({ hello: "world" })).toBeNull();
    expect(aplusKeys(null)).toBeNull();
  });
  it("week over week: changed, added, removed; the first read is the baseline", () => {
    const prev = { at: "2026-12-10T00:00:00.000Z", keys: { A000000001: "k1", A000000002: "k2", A000000003: "k3" } };
    const next = { at: "2026-12-17T00:00:00.000Z", keys: { A000000001: "k1b", A000000003: "k3", A000000004: "k4" } };
    const d = diffAplus(prev, next, ["A000000001", "A000000002", "A000000003", "A000000004"], ctx);
    expect(d.map((x) => x.entity)).toEqual(["A000000001 A+ changed", "A000000002 A+ removed", "A000000004 A+ added"]);
    expect(d[0]).toMatchObject({ area: "aplus", source: "snapshot_diff", raw: { seenFrom: prev.at } });
    expect(diffAplus(undefined, next, ["A000000001"], ctx)).toEqual([]);
  });
  it("Rocco's own A+ publish that week matches the change (who and why on one row)", () => {
    const d = diffAplus({ at: "2026-12-10T00:00:00.000Z", keys: { A000000001: "k1" } }, { at: "2026-12-17T00:00:00.000Z", keys: { A000000001: "k2" } }, ["A000000001"], ctx);
    const rocco: LogEntry = { id: "rocco-w-1", ...ctx, at: "2026-12-12T10:00:00.000Z", area: "aplus", entity: "Publish A+ content", source: "rocco", tool: "Rocco", who: "Praveen" };
    const rows = mergeLog([...d, rocco]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tool: "Rocco", confirmed: true, entityId: "A000000001" });
  });
  it("picks at most 50 ASINs, active first, from the listing snapshot", () => {
    const rows = [{ child_asin: "B0OLDOLD01", listing_status: "Inactive" }, { child_asin: "B0TESTTEST", listing_status: "Active" }, { child_asin: "bad" }];
    expect(aplusAsins(rows)).toEqual(["B0TESTTEST", "B0OLDOLD01"]);
    expect(aplusAsins(Array.from({ length: 80 }, (_, i) => ({ child_asin: `B0${String(i).padStart(8, "0")}` })))).toHaveLength(50);
  });
  it("one read Action, mocked: nothing read when there are no ASINs or it fails", async () => {
    const calls: string[] = [];
    const run = async (_a: string, type: string) => { calls.push(type); return { ok: true, id: "act1" }; };
    const wait = async () => ({ status: "COMPLETED", result: { records: [{ asin: "B0TESTTEST", contentReferenceKey: "k9" }] } });
    const now = new Date("2026-12-21T00:00:00Z");
    expect(await readAplus("a1", ["B0TESTTEST"], now, { run, wait })).toEqual({ at: now.toISOString(), keys: { B0TESTTEST: "k9" } });
    expect(calls).toEqual(["AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND"]);
    expect(await readAplus("a1", [], now, { run, wait })).toBeNull();
    expect(await readAplus("a1", ["B0TESTTEST"], now, { run: async () => ({ ok: false, error: "no" }), wait })).toBeNull();
  });
});

describe("extra feeds schedule (no network: the export function is a fake)", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  it("due every ~2 days", () => {
    expect(extrasDue(undefined, now)).toBe(true);
    expect(extrasDue("2026-12-20T12:00:00Z", now)).toBe(false);
    expect(extrasDue("2026-12-19T10:00:00Z", now)).toBe(true);
  });
  it("reads the five extra tables only for accounts that are due, and a failing table leaves the rest", async () => {
    const asked: string[] = [];
    const exp = async (pull: { table: string }, group: string[]) => {
      asked.push(`${pull.table}:${group.join("+")}`);
      if (pull.table === "amazon_ads_targets_history") throw new Error("boom");
      return new Map(group.map((id) => [id, [{ table: pull.table }]]));
    };
    const r = await logExports(exp as never, { adIds: ["a1", "a2"], ids: ["a1", "a2", "a3"], firstTime: () => false, extrasDue: (id) => id !== "a2", now });
    expect(asked.filter((x) => /history:|versions|branded/.test(x) && !x.startsWith("amazon_ads_entity_history"))).toEqual([
      "amazon_ads_campaigns_history:a1", "amazon_ads_ad_groups_history:a1", "amazon_ads_targets_history:a1", "amazon_promotion_versions:a1+a3", "amazon_notifications_branded_item_content_change:a1+a3",
    ]);
    expect(r.extras.get("a1")).toMatchObject({ campaigns: [{}], targets: undefined, promos: [{}], branded: [{}] });
    expect(r.extras.has("a2")).toBe(false);
    expect(r.extras.get("a3")?.campaigns).toBeUndefined();
  });
});
