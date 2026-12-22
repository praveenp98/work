import { HELP, HELP_SECTIONS, helpMarkdown } from "@/lib/help";
import { BRAND_ADS_LIMITS, brandAdsShort } from "@/lib/brand-ads-copy";
import { factsBlock, PRODUCT_LINES } from "@/lib/facts";
import { statusLine } from "@/lib/status";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/**
 * Everything an AI assistant needs to help a Rocco customer, in one plain file: what Rocco is, what it can and can't
 * do, pricing, and every help answer with exact steps. People paste rocco.works links into Claude/ChatGPT; this is
 * what those assistants should read.
 */
export function GET() {
  const body = [
    `# ${SITE.name}: full help (${SITE.domain})`,
    "",
    ...factsBlock(SITE.url),
    "",
    "Each customer's dashboard is private (rocco.works/w/<private link>); assistants can't open it, so ask the customer to paste what they see.",
    "",
    "# What Rocco can and can't do",
    `- Makes in Amazon after the team approves: negative keywords, bid changes, daily budget changes, new exact-match Sponsored Products campaigns from proven searches, campaign tidy-ups (names, portfolios, pausing idle campaigns), and undoing those. ${statusLine("sp_bids_negatives")} ${statusLine("sp_other", false)}`,
    `- Hire Rocco and Rocco Agency: ${brandAdsShort()}. Pause undoes it. Needs Brand Registry. ${BRAND_ADS_LIMITS} ${statusLine("brand_ads", false)}`,
    `- With approval: backend search terms, title, bullets, product details, A+ pages (text and image modules) and images into listing slots 2 to 7 (Hire Rocco, Rocco Listings, Launch kit). The main image is never changed. ${statusLine("listing_copy", false)} ${statusLine("aplus", false)}`,
    `- Rocco Reseller: Buy Box price match and aged-stock price drop inside the seller's min and max, after approval. Hire Rocco doesn't change prices. ${statusLine("prices", false)}`,
    "- Flags with exact manual steps: listing problems (suppressed, low sessions or conversion), coupons and Brand Tailored Promotions. Restock: Rocco creates the FBA shipment plan; the seller boxes and ships.",
    "- Does not do: main image changes, coupons, deals or promotions in Amazon, Sponsored Display, changes to Sponsored Brands campaigns the seller built, inventory shipments.",
    "- Ask Rocco (dashboard, text, Slack) only answers questions about the seller's Amazon business.",
    "",
    "# Products",
    ...PRODUCT_LINES(SITE.url).map((l) => `- ${l}`),
    "",
    ...HELP_SECTIONS.flatMap((sec) => [`# ${sec}`, "", ...HELP.filter((h) => h.section === sec).map((h) => helpMarkdown(h, SITE.url) + "\n")]),
    `# Notes`,
    `- ${SITE.disclaimer}`,
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
