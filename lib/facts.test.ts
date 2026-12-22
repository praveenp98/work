import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PLAN_LINES, factsBlock, PRODUCT_LINES } from "./facts";
import { STATUS, statusLine, honestStatus } from "./status";

describe("canonical facts (fix plan Dec 22)", () => {
  it("lists every plan with the checkout prices", () => {
    const t = PLAN_LINES.join("\n");
    for (const s of ["$279/mo", "$2,790/yr", "$99/mo", "$990/yr", "$149 (10+", "$49/mo or $490/yr", "$39 per Amazon account per month or $390 per account per year", "Launch kit: $49 once", "$19 per listing", "14-day money-back"]) expect(t).toContain(s);
  });
  it("says dry-run for every feature that hasn't run live, and live only for bids and negatives", () => {
    const live = Object.entries(STATUS).filter(([, f]) => f.status === "live").map(([k]) => k);
    expect(live).toEqual(["sp_bids_negatives"]);
    expect(statusLine("brand_ads")).toMatch(/dry-run checks; not yet run on a live customer account/);
    expect(honestStatus()).toMatch(/haven't run on a live customer account yet/);
  });
  it("the llms block and the product list carry status and links", () => {
    expect(factsBlock("https://x").join("\n")).toContain("Honest status:");
    expect(PRODUCT_LINES("https://x").some((l) => l.includes("https://x/brand-ads") && l.includes("Status:"))).toBe(true);
  });
  it("no public page claims a dry-run feature is live", () => {
    for (const p of ["app/brand-ads/page.tsx", "app/listings/page.tsx", "app/pricing/page.tsx", "app/tools/ai-shopping-check/page.tsx"]) {
      const s = readFileSync(p, "utf8");
      expect(s, p).not.toMatch(/it's live in Amazon|puts it all live|Live after your yes|puts the new bullets live/);
    }
    expect(readFileSync("app/llms.txt/route.ts", "utf8")).not.toContain("never changes Amazon from a chat");
    expect(readFileSync("lib/help.ts", "utf8")).not.toMatch(/opening soon|text modules only/);
  });
});
