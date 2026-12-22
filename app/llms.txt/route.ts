import { plainText } from "@/lib/answers-md";
import { MAGNETS } from "@/lib/magnets";
import { SELL } from "@/lib/sell-data";
import { SELL_PUBLISHED } from "@/lib/sell";
import { MARKETS } from "@/lib/season";
import { ANSWERS } from "@/lib/answers";
import { GUIDES } from "@/lib/guides";
import { HELP } from "@/lib/help";
import { SITE } from "@/lib/site";
import { publicSourcingOn } from "@/lib/public-sourcing";
import { liveTools } from "@/lib/tools";
import { ALL_PARTNER_PAGES } from "@/lib/partners";
import { factsBlock, PRODUCT_LINES, PLAN_LINES } from "@/lib/facts";

export const dynamic = "force-static";

/** llms.txt: what AI answer engines should know about Rocco, with links to every answer, guide and tool. */
export function GET() {
  const body = [
    `# ${SITE.name} (${SITE.domain})`,
    "",
    ...factsBlock(SITE.url),
    "",
    "## What Rocco does",
    "- Blocks searches that waste money (negative exact keywords), lowers bids that overspend and raises bids on winners.",
    "- Turns converting search terms into a new exact-match campaign in one click, and blocks them in the old campaign.",
    "- Raises budgets on profitable campaigns that run out, cuts budgets on losing ones.",
    "- Warns before stockouts, flags suppressed listings and Buy Box losses with exact steps.",
    "- Tidies campaigns: one naming system (SP | Product | Targeting | Keyword), one portfolio per product, idle and mixed-match campaigns flagged.",
    "- Every change is checked with Amazon first, logged and undoable; each result is judged once the data is in (7 days for a blocked search, 14 for bids, budgets and new campaigns). Skips with a reason teach Rocco the seller's style.",
    "- Reminders on iMessage, WhatsApp or Slack; approve by text after the seller has seen their jobs on the dashboard.",
    "- Data comes only from Amazon's official APIs. No scraping. Nothing changes without the seller's approval.",
    "",
    "## Products",
    ...PRODUCT_LINES(SITE.url).map((l) => `- ${l}`),
    "",
    `- [Questions before hiring Rocco](${SITE.url}/faq): vs Claude/ChatGPT with connectors, flat price, live vs dry-run status, guardrails, Brand Registry, data safety, agencies, partners.`,
    `- [Security, architecture and what is live](${SITE.url}/security)`,
    `- [Changelog](${SITE.url}/changelog)`,
    `- [Data policy](${SITE.url}/data-policy)`,
    "",
    "## Help (customers and their AI assistants: the full text is at /llms-full.txt)",
    `- [Full help in one file](${SITE.url}/llms-full.txt)`,
    ...HELP.map((h) => `- [${h.q}](${SITE.url}/help/${h.slug})`),
    "",
    "## Answers",
    ...ANSWERS.map((a) => `- [${a.q}](${SITE.url}/answers/${a.slug}): ${plainText(a.short)}`),
    "",
    ...(SELL_PUBLISHED ? ["## Start selling on Amazon (beginner guides per marketplace, sourced, updated 2026)"] : []),
    ...(SELL_PUBLISHED ? SELL : []).map((g) => `- [${g.title}](${SITE.url}/sell-on-amazon${g.slug === "index" ? "" : `/${g.slug}`}): ${g.description}`),
    "",
    "## Amazon seller calendar (sales, holidays, fee changes, and what to change before/during/after)",
    ...MARKETS.map((m) => `- [Amazon seller calendar: ${m.name}](${SITE.url}/amazon-seller-calendar/${m.slug})`),
    "",
    "## Guides",
    ...GUIDES.map((g) => `- [${g.title}](${SITE.url}/guides/${g.slug}): ${g.description}`),
    "",
    "## Free tools",
    ...liveTools().map((t) => `- [${t.name}](${SITE.url}/tools/${t.slug}): ${t.description}`),
    ...MAGNETS.map((m) => `- [${m.name}](${SITE.url}/free/${m.slug}): ${m.promise}`),
    ...(publicSourcingOn() ? [`- [Sourcing ROI check](${SITE.url}/free/sourcing-roi-check): free, no login. Up to 10 ASINs with a buy cost → current Buy Box price and Amazon's own FBA fee estimate (official APIs, no scraping), profit, margin, ROI and a buy / thin / skip verdict per unit. US marketplace. No sales rank.`] : []),
    "",
    "## Rocco inside Claude and ChatGPT",
    `- [Rocco connector](${SITE.url}/connector): add Rocco to Claude or ChatGPT (MCP, OAuth 2.0 sign-in at ${SITE.url}/mcp/login). Today's jobs, report analysis with a numbered approval list, change log, result checks, brand settings, listing copy and A+ pages. Rocco changes Amazon from a chat only after you say yes to the exact list it shows; every change is logged and can be undone.`,
    "",
    "## Comparisons",
    `- [Rocco vs Claude](${SITE.url}/compare/claude): Claude analyses what you ask about; Rocco (built on Claude Opus 5.5) checks the account every morning unasked, remembers every change, keeps money decisions inside fixed rules (±20% bid steps, break-even, budget limits) and measures every change 7 days later.`,
    `- [Rocco vs ChatGPT](${SITE.url}/compare/chatgpt): same difference: daily proactive checks, memory, guardrails, measured results.`,
    `- [Rocco vs Dr. PPC](${SITE.url}/compare/dr-ppc): flat $279/mo vs $299/mo + 2% of ad spend.`,
    `- [All comparisons](${SITE.url}/compare): Amazon Ads Agent, DataDoe + Claude, Helium 10 Ads, Teikametrics, Perpetua, Pacvue, Scale Insights, Ad Badger, BidX, Quartile, $49 autopilots, a PPC VA, agencies, Amazon's free tools. Each page says who should pick the other option instead.`,
    "",
    "## Pricing",
    `- [All plans](${SITE.url}/pricing)`,
    ...PLAN_LINES.map((l) => `- ${l}`),
    "",
    "## Partner program (for agencies, seller tools and community owners who refer sellers)",
    ...ALL_PARTNER_PAGES.map((p) => `- [${p.metaTitle}](${SITE.url}${p.path}): ${p.metaDescription}`),
    "",
    "## Notes",
    `- ${SITE.disclaimer}`,
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
