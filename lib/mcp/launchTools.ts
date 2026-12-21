import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { beforeYouShip, ninetyDayPlan } from "../launch-kit";
import { fmtDate } from "../season";
import { SITE } from "../site";
import type { McpContext } from "./server";

/**
 * Launch kit in Claude (lib/launch-kit.ts): the dated 90-day plan and the before-you-ship checklist for a product that
 * isn't on Amazon yet. Pure, read only: no Amazon call, no AI spend. The listing copy and images are made in the image
 * studio (or listing_copy_draft / aplus tools once the product is live).
 */
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const MARK = { block: "✗ fix first", warn: "! check", todo: "□ to do", done: "✓ done" } as const;

export function launchPlanText(a: { product?: string; market?: string; launchDate?: string; price?: number; category?: string; hasBrandRegistry?: boolean; hasGtin?: boolean; listingText?: string; fba?: boolean }, kitUrl: string, now = new Date()): string {
  const plan = ninetyDayPlan(a, now);
  const checks = beforeYouShip({ category: a.category, market: a.market, hasGtin: a.hasGtin, hasBrandRegistry: a.hasBrandRegistry, claims: a.listingText, fba: a.fba });
  const lines = [
    `Launch plan${a.product ? ` for ${a.product}` : ""} (${plan[0].date} → day 90):`,
    ...plan.map((s) => `- ${s.day === 0 ? "Launch day" : `Day ${s.day}`} (${fmtDate(s.date)}) · ${s.title}: ${s.detail}${s.rocco ? " [Rocco does it after your yes]" : " [you, in Seller Central]"}`),
    "",
    "Before you ship:",
    ...checks.map((c) => `- ${MARK[c.status]} · ${c.title}: ${c.detail}`),
    "",
    `Save it as a launch kit, make the listing copy, images and A+ page, and put it all live with Undo once the product is on Amazon: ${kitUrl}`,
    "Nothing was changed in Amazon.",
  ];
  return lines.join("\n");
}

export function registerLaunchTools(server: McpServer, { token }: McpContext) {
  server.registerTool("launch_plan", {
    title: "Launch plan for a new product",
    description: "For a product that isn't on Amazon yet (or just launched): a dated 90-day launch plan (launch campaigns, coupon, reviews the allowed way, the first shopping moment in the marketplace, weekly checks Rocco runs) and the before-you-ship checklist (barcodes, Brand Registry, category approval, safety documents, listing text check, FBA labels and prep). Read only, changes nothing. Use for \"how do I launch my product\", \"launch plan\", \"what do I need before I ship to Amazon\".",
    inputSchema: {
      product: z.string().max(120).optional().describe("Product name, e.g. \"bamboo cutting board\"."),
      market: z.string().max(4).optional().describe("Marketplace code: US, UK, DE, CA, IN, AU, JP or AE. Default US."),
      launchDate: z.string().max(10).optional().describe("Launch date YYYY-MM-DD. Default today."),
      price: z.number().positive().max(100000).optional().describe("Selling price."),
      category: z.string().max(80).optional().describe("Category in plain words (kitchen, toys, supplements…)."),
      hasBrandRegistry: z.boolean().optional(),
      hasGtin: z.boolean().optional().describe("Has barcodes (UPC/EAN)."),
      listingText: z.string().max(4000).optional().describe("Title, bullets and search terms to check for claims Amazon removes."),
      fba: z.boolean().optional().describe("Ships to Amazon's warehouses (FBA). Default true."),
    },
    annotations: ro,
  }, async (a) => ({ content: [{ type: "text" as const, text: launchPlanText(a, `${SITE.url}/w/${token}/launch-kit?new=1`) }] }));
}
