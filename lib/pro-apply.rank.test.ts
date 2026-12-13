import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { type: string; details: Record<string, unknown>; dry: boolean }[] = [];
vi.mock("./datadoe", async (orig) => {
  const real = await orig<typeof import("./datadoe")>();
  return {
    ...real,
    runAction: vi.fn(async (_a: string, type: string, details: Record<string, unknown>, o: { dryRun?: boolean }) => { calls.push({ type, details, dry: !!o?.dryRun }); return { ok: true, id: `act-${calls.length}` }; }),
    waitForAction: vi.fn(async () => ({ status: "COMPLETED", result: { campaignId: "C9", adGroupId: "G9" } })),
  };
});

import { createRankCampaign } from "./pro-apply";
import type { Proposal } from "./rules/types";

const p = (code: string, target: string, sku: string, bid: number): Proposal => ({ code, kind: "rank", campaign: "Rocco - Rank", adGroup: `Product ${sku}`, target, matchType: "exact", proposed: bid, reason: "", valueMonthly: 0, undo: "", skus: [sku] });

describe("createRankCampaign", () => {
  beforeEach(() => { calls.length = 0; });
  it("makes one campaign, one ad group + product ad per product, exact keywords at the bids shown; every step dry-run first", async () => {
    const r = await createRankCampaign({ id: "A1", country: "US" }, [p("R1", "habit tracker journal", "HN-1", 1.1), p("K1", "goal planner", "HN-1", 0.9), p("R2", "food journal", "FJ-1", 0.8)], "k", new Date("2026-12-13T00:00:00Z"));
    expect(r.status).toBe("applied");
    expect(r.campaignId).toBe("C9");
    const live = calls.filter((c) => !c.dry);
    expect(calls.filter((c) => c.dry)).toHaveLength(live.length);
    expect(live.map((c) => c.type)).toEqual(["AMAZON_ADS_CAMPAIGNS_ADD", "AMAZON_ADS_AD_GROUPS_ADD", "AMAZON_ADS_ADS_ADD", "AMAZON_ADS_TARGETS_ADD", "AMAZON_ADS_AD_GROUPS_ADD", "AMAZON_ADS_ADS_ADD", "AMAZON_ADS_TARGETS_ADD"]);
    const camp = (live[0].details.campaigns as { name: string; budgets: unknown }[])[0];
    expect(camp.name).toBe("Rocco - Rank - 2026-12-13");
    expect(JSON.stringify(camp.budgets)).toContain("15"); // 3 searches × $5
    const t = JSON.stringify(live[3].details);
    expect(t).toContain("habit tracker journal");
    expect(t).toContain("EXACT");
    expect(t).toContain("1.1");
    expect(r.done.join(" ")).toContain("HN-1: 2 exact keywords");
  });
  it("refuses without a product to advertise", async () => {
    const r = await createRankCampaign({ id: "A1", country: "US" }, [{ ...p("R1", "x y", "S", 1), skus: [] }], "k");
    expect(r.status).toBe("manual");
    expect(calls).toHaveLength(0);
  });
});
