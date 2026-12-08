import { approved } from "./test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { restockTitle } from "./jobs";
import { analyzeStock } from "./rules/stock";
import { applyMany, planFor } from "./apply";
import { skusByAdGroup } from "./create-campaign";
import { CATS, buildJobs } from "./jobs";
import type { Proposal } from "./rules/types";
import type { Snapshot } from "./store/types";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const P = (code: string, kind: Proposal["kind"], v: number, extra: Partial<Proposal> = {}): Proposal =>
  ({ code, kind, campaign: "SP - Board", adGroup: "ag", target: `term ${code}`, reason: "r", valueMonthly: v, undo: "", ...extra });

describe("today's work as jobs, not 20 single-change cards", () => {
  const ps = [
    P("N1", "negative", 40), P("N2", "negative", 25), P("N3", "negative", 5),
    P("B1", "bid", 30, { current: 1.2, proposed: 0.9 }), P("B2", "bid", 0, { current: 0.5, proposed: 0.6 }),
    P("H1", "harvest", 0, { proposed: 0.8 }), P("H2", "harvest", 0, { proposed: 0.7 }),
    P("G1", "budget", 120, { current: 20, proposed: 25 }), P("G2", "budget", 60, { current: 50, proposed: 30 }),
  ];
  it("groups by the job a manager would do, with one approve per job", () => {
    const jobs = buildJobs(ps);
    const by = Object.fromEntries(jobs.map((j) => [j.kind, j]));
    expect(by.negatives.title).toBe("Block 3 searches that waste money");
    expect(by.negatives.codes).toEqual(["N1", "N2", "N3"]);
    expect(by.negatives.value).toBe(70);
    expect(by.bids_down.codes).toEqual(["B1"]);
    expect(by.bids_up.codes).toEqual(["B2"]);
    expect(by.new_campaign).toMatchObject({ mode: "create", title: "New exact campaign: 2 proven searches" });
    expect(by.budget_up.codes).toEqual(["G1"]);
    expect(by.budget_down.codes).toEqual(["G2"]);
    expect(by.bids_down.items[0].detail).toContain("$1.20 → $0.90");
  });
  it("jobs sit in fixed sections (stock, blocks, bids, budgets, new campaigns…); Claude's pick leads its section", () => {
    const inv = { kind: "inventory", stats: { atRisk: 2 }, extra: { findings: [{ title: "SKU-1 runs out in 9 days", detail: "send 300" }] } } as unknown as Snapshot;
    const plan = { at: "", basis: "", brief: null, picks: [{ codes: ["G2"], title: "x", why: "Over target, losing money." }] };
    const jobs = buildJobs(ps, { plan, inv });
    expect(jobs[0]).toMatchObject({ kind: "restock", cat: "stock", mode: "manual", title: "Restock 2 products before they run out" });
    const cats = jobs.map((j) => CATS.findIndex((c) => c.id === j.cat));
    expect(cats).toEqual([...cats].sort((x, y) => x - y)); // sections never interleave
    const budgets = jobs.filter((j) => j.cat === "budgets");
    expect(budgets[0]).toMatchObject({ kind: "budget_down", why: "Over target, losing money." });
    expect(budgets[0].items[0].picked).toBe(true);
    expect(jobs.filter((j) => j.cat === "bids").map((j) => j.kind).sort()).toEqual(["bids_down", "bids_up"]);
  });
  it("every job says what happens in Amazon; a block says the keywords stay on", () => {
    for (const j of buildJobs(ps)) expect(j.action.length).toBeGreaterThan(40);
    expect(buildJobs(ps).find((j) => j.kind === "negatives")!.action).toMatch(/negative exact.*stay on/s);
  });
});

describe("making the changes", () => {
  it("budget changes use DataDoe's campaign update (format checked with a dry run)", () => {
    expect(planFor(P("G1", "budget", 1, { current: 20, proposed: 25, ids: { campaignId: "55" } }))).toEqual({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE", details: { campaigns: [{ campaignId: "55", budgets: [{ budgetType: "MONETARY", recurrenceTimePeriod: "DAILY", budgetValue: { monetaryBudgetValue: { monetaryBudget: { value: 25 } } } }] }] } });
  });
  it("a job goes out as one Action per type; a rejected batch is retried item by item", async () => {
    vi.stubEnv("DATADOE_API_KEY", "k");
    const sent: { type: string; n: number; dry: boolean }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init?: RequestInit) => {
      const b = JSON.parse(String(init!.body));
      const list = (b.details.targets ?? b.details.campaigns) as { targetDetails?: { keywordTarget: { keyword: string } } }[];
      sent.push({ type: b.type, n: list.length, dry: !!b.dryRun });
      const bad = list.some((x) => x.targetDetails?.keywordTarget.keyword === "term N2");
      if (b.dryRun && bad) return Response.json({ message: "invalid keyword" }, { status: 400 });
      return Response.json({ actionId: b.dryRun ? null : `a-${sent.length}`, status: b.dryRun ? "VALIDATED" : "QUEUED" });
    }));
    const ids = { campaignId: "1", adGroupId: "2" };
    const out = await approved(["acct"], () => applyMany("acct", [P("N1", "negative", 1, { ids }), P("N2", "negative", 1, { ids }), P("N3", "negative", 1, { ids }), P("G1", "budget", 1, { proposed: 25, ids: { campaignId: "9" } }), P("H1", "harvest", 0)], "k"));
    expect(out.map((o) => `${o.code}:${o.status}`)).toEqual(["N1:applied", "N2:failed", "N3:applied", "G1:applied", "H1:manual"]);
    expect(sent[0]).toEqual({ type: "AMAZON_ADS_TARGETS_ADD", n: 3, dry: true }); // whole job first
    expect(sent.filter((s) => !s.dry && s.type === "AMAZON_ADS_CAMPAIGNS_UPDATE")).toHaveLength(1);
  });
  it("finds the SKU a search sells through (ads raw format seen on a real account)", () => {
    const m = skusByAdGroup([
      { ad_group_id: "10", ad_campaign_type: "SPONSORED_PRODUCTS", ad_state: "ENABLED", ad_creative_products: '[{"productId":"W4-3ZND-PRCY","productIdType":"SKU"}]' },
      { ad_group_id: "10", ad_campaign_type: "SPONSORED_PRODUCTS", ad_state: "ENABLED", ad_creative_products: '[{"productId":"B0ASIN","productIdType":"ASIN"}]' },
      { ad_group_id: "11", ad_campaign_type: "SPONSORED_BRANDS", ad_state: "ENABLED", ad_creative_products: '[{"productId":"0692726713","productIdType":"ASIN"}]' },
      { ad_group_id: "12", ad_campaign_type: "SPONSORED_PRODUCTS", ad_state: "ARCHIVED", ad_creative_products: '[{"productId":"OLD","productIdType":"SKU"}]' },
    ]);
    expect(m.get("10")).toEqual([{ id: "W4-3ZND-PRCY", type: "SKU" }, { id: "B0ASIN", type: "ASIN" }]);
    expect(m.has("11")).toBe(false);
    expect(m.has("12")).toBe(false);
  });
});

describe("stock wording", () => {
  it("says out of stock when it already is, not 'before it runs out'", () => {
    expect(restockTitle(1, 1)).toBe("Restock 1 product: it's out of stock");
    expect(restockTitle(3, 1)).toBe("Restock 3 products (1 already out of stock)");
    expect(restockTitle(2, 0)).toBe("Restock 2 products before they run out");
    const a = analyzeStock([{ sku: "BSJ", asin: "B0X", name: "Budgeting Sidekick Journal", available: 0, inbound: 0, sold30: 2, daysOfSupply: 0 } as never]);
    expect(a.findings[0].title).toMatch(/out of stock/);
    expect(a.proposals[0].reason).toMatch(/out of stock\. Pause its ads/);
  });
});


import { adIdsForSku } from "./stock-ads";
import { reversePlan } from "./undo";
describe("out-of-stock ads", () => {
  it("one tap pauses only that SKU's enabled SP ads; undo turns the same ads back on", () => {
    const ad = (id: string, sku: string, state = "ENABLED", type = "SPONSORED_PRODUCTS") => ({ ad_id: id, ad_campaign_type: type, ad_state: state, ad_creative_products: JSON.stringify([{ productId: "B0X", productIdType: "ASIN" }, { productId: sku, productIdType: "SKU" }]) });
    expect(adIdsForSku([ad("1", "BSJ"), ad("2", "BSJ FBM"), ad("3", "BSJ", "PAUSED"), ad("4", "BSJ", "ENABLED", "SPONSORED_BRANDS"), ad("5", "BSJ")], "BSJ")).toEqual(["1", "5"]);
    const out = analyzeStock([{ sku: "BSJ", asin: "B0X", name: "Budgeting Sidekick Journal", available: 0, inbound: 0, sold30: 2, daysOfSupply: 0 } as never]).proposals;
    const jobs = buildJobs(out);
    expect(jobs[0].mode).toBe("auto");
    expect(jobs[0].title).toMatch(/Pause ads on 1 out-of-stock product/);
    const low = analyzeStock([{ sku: "B", asin: "B0Y", name: "Other", available: 10, inbound: 0, sold30: 60, daysOfSupply: 5 } as never]).proposals;
    expect(buildJobs(low)[0].mode).toBe("manual");
    const plan = reversePlan({ ...out[0], ids: { adIds: ["1", "5"] } });
    expect(plan?.type).toBe("AMAZON_ADS_ADS_UPDATE");
    expect(plan?.details.ads).toEqual([{ adId: "1", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED" }, { adId: "5", adProduct: "SPONSORED_PRODUCTS", state: "ENABLED" }]);
  });
});
