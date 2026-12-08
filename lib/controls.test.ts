import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./store/memory";
import { setStoreForTests } from "./store";
import type { Run, Workspace } from "./store/types";
import type { Proposal } from "./rules/types";
import { cleanRule, pickRule, ruleCovers, rulesOf, setPaused, verdictOf, type AutoRule } from "./controls";
import { allows } from "./roles";
import { reversePlan, CANT_UNDO } from "./undo";
import { allIds } from "./apply";
import { explainJob } from "./jobs";
import { resetStopCache } from "./amazon/stops";

const P = (o: Partial<Proposal>): Proposal => ({ code: "B1", kind: "bid", campaign: "C", adGroup: "G", target: "kw", reason: "r", valueMonthly: 10, undo: "u", ids: { campaignId: "c1", adGroupId: "g1", keywordId: "k1" }, ...o });
const rule = (o: Partial<AutoRule> = {}): AutoRule => cleanRule({ name: "r", accountId: "*", kinds: ["negative", "bid", "budget"], direction: "down", ...o }, "Sam", ["acct-a", "acct-b"])!;

describe("auto-approve rules", () => {
  it("clamps every limit inside the hard caps, whatever the form sent", () => {
    const r = cleanRule({ accountId: "acct-a", kinds: ["bid"], maxBidChangePct: 5, maxBudgetIncrease: 99999, maxPerDay: 1e6 }, "Sam", ["acct-a"])!;
    expect(r.maxBidChangePct).toBe(0.2);
    expect(r.maxBudgetIncrease).toBe(200);
    expect(r.maxPerDay).toBe(100);
  });
  it("refuses a rule with no kind or for an account that isn't the team's", () => {
    expect(cleanRule({ accountId: "acct-a", kinds: [] }, "x", ["acct-a"])).toBeNull();
    expect(cleanRule({ accountId: "someone-elses", kinds: ["bid"] }, "x", ["acct-a"])).toBeNull();
  });
  it("happy path: a cuts-only rule approves a bid cut and a negative, not a raise", () => {
    const r = rule();
    expect(ruleCovers(r, P({ current: 1, proposed: 0.85 }), "acct-a")).toBe(true);
    expect(ruleCovers(r, P({ kind: "negative" }), "acct-a")).toBe(true);
    expect(ruleCovers(r, P({ current: 1, proposed: 1.1 }), "acct-a")).toBe(false);
  });
  it("limit: a raise past the rule's own size is left for a person", () => {
    const r = rule({ direction: "any", maxBidChangePct: 0.1, maxBudgetIncrease: 20 });
    expect(ruleCovers(r, P({ current: 1, proposed: 1.1 }), "acct-a")).toBe(true);
    expect(ruleCovers(r, P({ current: 1, proposed: 1.15 }), "acct-a")).toBe(false);
    expect(ruleCovers(r, P({ kind: "budget", current: 40, proposed: 60 }), "acct-a")).toBe(true);
    expect(ruleCovers(r, P({ kind: "budget", current: 40, proposed: 61 }), "acct-a")).toBe(false);
  });
  it("limit: the daily cap per rule", () => {
    const r = rule({ maxPerDay: 2 });
    expect(pickRule([r], P({ kind: "negative" }), "acct-a", { [r.id]: 1 })).toBe(r);
    expect(pickRule([r], P({ kind: "negative" }), "acct-a", { [r.id]: 2 })).toBeNull();
  });
  it("isolation: a rule for client A never approves client B's changes", () => {
    const r = rule({ accountId: "acct-a" });
    expect(ruleCovers(r, P({ kind: "negative" }), "acct-a")).toBe(true);
    expect(ruleCovers(r, P({ kind: "negative" }), "acct-b")).toBe(false);
  });
  it("listing, price and new-campaign changes are never auto-approved", () => {
    const r = rule({ direction: "any", kinds: ["negative", "bid", "budget", "pacing", "placement", "ads_down"] });
    for (const kind of ["price", "harvest", "removal", "structure"] as const) expect(ruleCovers(r, P({ kind, current: 10, proposed: 9 }), "acct-a")).toBe(false);
  });
  it("the old autonomy ladder reads as the same rules", () => {
    expect(rulesOf({ autonomy: "approve" })).toEqual([]);
    const g = rulesOf({ autonomy: "guardrails" })[0];
    expect(ruleCovers(g, P({ current: 1, proposed: 0.9 }), "x")).toBe(true);
    expect(ruleCovers(g, P({ kind: "budget", current: 40, proposed: 50 }), "x")).toBe(false);
    expect(ruleCovers(rulesOf({ autonomy: "auto" })[0], P({ kind: "budget", current: 40, proposed: 50 }), "x")).toBe(true);
  });
});

describe("roles", () => {
  it("owner and approver can approve; proposer and viewer can't; the bare link can unless sign-in is required", () => {
    expect(allows("owner", "admin")).toBe(true);
    expect(allows("approver", "approve")).toBe(true);
    expect(allows("approver", "admin")).toBe(false);
    expect(allows("proposer", "approve")).toBe(false);
    expect(allows("proposer", "propose")).toBe(true);
    expect(allows("viewer", "propose")).toBe(false);
    expect(allows("link", "approve")).toBe(true);
    expect(allows("link", "approve", true)).toBe(false);
    expect(allows("link", "admin")).toBe(false);
  });
});

describe("reasons, undo and measurement", () => {
  it("every job says why, the expected effect and the cap", () => {
    const e = explainJob("negatives", [P({ kind: "negative", reason: "12 clicks, no orders", valueMonthly: 30 })], 30);
    expect(e.why).toBeTruthy();
    expect(e.effect).toMatch(/\$/);
    expect(e.cap).toBeTruthy();
  });
  it("a negative Rocco made can be undone once Amazon's target ID is kept", () => {
    expect(reversePlan(P({ kind: "negative", ids: {} }))).toBeNull();
    expect(reversePlan(P({ kind: "negative", ids: { campaignId: "c", adGroupId: "g" } }))?.lookup).toBe(true);
    const plan = reversePlan(P({ kind: "negative", ids: { campaignId: "c", adGroupId: "g", targetId: "t-9" } }))!;
    expect(plan.type).toBe("AMAZON_ADS_TARGETS_REMOVE");
    expect(plan.details).toEqual({ targets: [{ targetId: "t-9", adProduct: "SPONSORED_PRODUCTS" }] });
  });
  it("reads every created target ID, in order, from DataDoe's result", () => {
    expect(allIds({ result: { targets: { success: [{ index: 0, targetId: "a" }, { index: 1, targetId: "b" }] } } }, "targetId")).toEqual(["a", "b"]);
  });
  it("lists what can't be undone", () => expect(CANT_UNDO.map((c) => c.what)).toEqual(expect.arrayContaining(["New campaigns", "Removal orders"])));
  it("7-day verdicts: kept, reversed, inconclusive", () => {
    expect(verdictOf({ status: "worked" })).toBe("kept");
    expect(verdictOf({ status: "worse" })).toBe("reversed");
    expect(verdictOf({ status: "reverted" })).toBe("reversed");
    expect(verdictOf({ status: "no_effect" })).toBe("inconclusive");
    expect(verdictOf({ status: "applied" })).toBe("measuring");
    expect(verdictOf({ status: "not_enough_data" })).toBe("measuring"); // waiting, not a result (matches the log filters)
  });
});

describe("pause and autopilot under rules", () => {
  let store: MemoryStore, ws: Workspace;
  const sent: { url: string; body: { type?: string; sellerOrVendorId?: string; dryRun?: boolean } }[] = [];
  beforeEach(async () => {
    resetStopCache();
    sent.length = 0;
    store = new MemoryStore(); setStoreForTests(store);
    ws = await store.createWorkspace("h");
    ws.licensed = true;
    ws.amazon = { accounts: [{ id: "acct-a", name: "Client A", country: "US", connectedAt: "2026-01-01" }, { id: "acct-b", name: "Client B", country: "US", connectedAt: "2026-01-01" }] };
    ws.brands = { "Client A": {}, "Client B": {} };
    ws.autoRules = [rule({ accountId: "acct-a", name: "Waste cuts A" })];
    await store.saveWorkspace(ws);
    const run = (brand: string): Run => ({ id: `run-${brand}`, workspaceId: ws.id, brand, kind: "sp_search_term", createdAt: new Date().toISOString(), proposals: [P({ code: "N1", kind: "negative", target: `${brand} junk` }), P({ code: "B2", current: 1, proposed: 1.3, target: `${brand} raise` })] });
    await store.addRun(run("Client A")); await store.addRun(run("Client B"));
    vi.stubEnv("DATADOE_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async (u: string, init?: RequestInit) => { sent.push({ url: String(u), body: init?.body ? JSON.parse(String(init.body)) : {} }); return Response.json({ id: "act-1", status: "SUCCEEDED" }); }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("makes only what the rule covers, names the rule as approver, and leaves the raise for a person", async () => {
    const { runAutopilot } = await import("./autopilot");
    const r = await runAutopilot(store, ws.id, { id: "acct-a", name: "Client A" });
    expect(r.made.map((p) => p.code)).toEqual(["N1"]);
    const live = sent.filter((s) => s.url.endsWith("/actions") && !s.body.dryRun);
    expect(live).toHaveLength(1);
    expect(live[0].body.sellerOrVendorId).toBe("acct-a");
    const [a] = await store.listActions(ws.id, { brand: "Client A" });
    expect(a).toMatchObject({ code: "N1", ruleId: ws.autoRules![0].id, approvedBy: 'rule "Waste cuts A"', accountId: "acct-a", proposedBy: "Rocco" });
    const [w] = await store.listWrites(ws.id, { accountId: "acct-a" });
    expect(JSON.stringify(w)).toContain("Waste cuts A");
  });
  it("isolation: client A's rule makes nothing in client B", async () => {
    const { runAutopilot } = await import("./autopilot");
    expect((await runAutopilot(store, ws.id, { id: "acct-b", name: "Client B" })).made).toEqual([]);
    expect(sent.filter((s) => s.url.endsWith("/actions"))).toHaveLength(0);
  });
  it("a paused client gets nothing, and the pause is logged with who", async () => {
    expect(setPaused(ws, "acct-a", true, "Sam")).toBe(true);
    await store.saveWorkspace(ws);
    expect(ws.controlLog?.at(-1)).toMatchObject({ by: "Sam", accountId: "acct-a" });
    const { runAutopilot } = await import("./autopilot");
    expect((await runAutopilot(store, ws.id, { id: "acct-a", name: "Client A" })).made).toEqual([]);
    expect(sent.filter((s) => s.url.endsWith("/actions"))).toHaveLength(0);
  });
});
