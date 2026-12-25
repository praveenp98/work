import { PRICE, RESELLER_PRICE, LISTINGS_PRICE, LOGS_PRICE, KIT_PRICE, TACTICS_PRICE } from "./pricing";
import { AGENCY, LISTINGS, LOGS } from "./tier";
import { EXTRA_ACCOUNT_CENTS } from "./accounts";
import { MAKEOVER } from "./makeover";
import { GUARANTEE_DAYS } from "./guarantee";
import { honestStatus, statusLine } from "./status";

/**
 * The canonical facts about Rocco (fix plan Dec 22, 2026, §4): one block that llms.txt, llms-full.txt and /press all
 * print, built from the same price constants checkout uses (lib/pricing, lib/tier) and the status in lib/status.ts,
 * so the three can't drift apart again.
 */
const d = (c: number) => `$${(c / 100).toLocaleString("en-US")}`;
const band = (i: number) => AGENCY.bands[i];

export const FACTS_ABOUT =
  "Rocco (rocco.works) is an AI Amazon manager built by Veen. A seller connects Seller Central and Amazon Ads through Amazon's own sign-in, via DataDoe, an Amazon-approved data partner. Every morning Rocco lists the fixes worth making, ranked by money. Nothing changes in Amazon until the seller approves it: on the dashboard, by text, or in Claude or ChatGPT through the Rocco connector. Every change is checked with Amazon first, logged, and most can be undone in one tap.";

/** Every plan and one-time price, one line each. */
export const PLAN_LINES: string[] = [
  `Hire Rocco: ${PRICE.monthly}/mo or ${PRICE.annual}/yr, whole team, 3 Amazon accounts included, +${d(EXTRA_ACCOUNT_CENTS)}/mo per extra account. ${MAKEOVER.included} listing makeovers included.`,
  `Rocco Reseller: ${RESELLER_PRICE.monthly}/mo or ${RESELLER_PRICE.annual}/yr, for arbitrage, online-retail and wholesale sellers.`,
  `Rocco Agency: per Amazon account per month, billed yearly ${d(band(0).perMonthYearlyCents)} (${AGENCY.bands[0].min}+ accounts) / ${d(band(1).perMonthYearlyCents)} (${band(1).min}+) / ${d(band(2).perMonthYearlyCents)} (${band(2).min}+), or ${d(band(0).monthlyCents)} / ${d(band(1).monthlyCents)} / ${d(band(2).monthlyCents)} billed monthly. Minimum ${AGENCY.minSeats} accounts.`,
  `Rocco Listings: ${LISTINGS_PRICE.monthly}/mo or ${LISTINGS_PRICE.annual}/yr. ${LISTINGS.listings} listings on the monthly calendar (+${d(LISTINGS.extraListingCents)}/mo per extra listing) and one full listing makeover a month.`,
  `Rocco Logs: ${LOGS_PRICE.monthly} per Amazon account per month or ${LOGS_PRICE.annual} per account per year, minimum ${LOGS.minSeats} accounts.`,
  `Rocco Tactics: ${TACTICS_PRICE.monthly}/mo or ${TACTICS_PRICE.annual}/yr for the whole Amazon tactics library, on the site and in Claude. Included in Hire Rocco and Rocco Agency.`,
  `Launch kit: ${KIT_PRICE} once, for one new product.`,
  `A+ skill in Claude and listing makeovers: $${MAKEOVER.priceUsd} per listing (included makeovers on Hire Rocco and Rocco Listings first).`,
  `${GUARANTEE_DAYS}-day money-back guarantee on plans. Flat prices, never a % of ad spend.`,
];

export const FACTS_TECH =
  "Runs on Anthropic's Claude Opus 5.5; listing and A+ images are drawn with Google's Gemini API. The money maths (bid limits, break-even, budget caps, restock quantities) runs on fixed, tested rules. Amazon data is never used to train AI models. Support: human@rocco.works (a person replies, usually the same day).";

/** Products launched Dec 2026, for llms.txt / llms-full.txt / press, each with its honest status. */
export const PRODUCT_LINES = (url: string): string[] => [
  `[Brand ads](${url}/brand-ads): Sponsored Brands product image ads built from the searches that already sell, bids worked back from the price. In Hire Rocco and Rocco Agency; needs Brand Registry. ${statusLine("brand_ads", false)}`,
  `[Rocco Listings](${url}/listings): ${LISTINGS_PRICE.monthly}/mo or ${LISTINGS_PRICE.annual}/yr. Monthly listing calendar for ${LISTINGS.listings} listings from Search Query Performance, Brand Analytics and the season (+${d(LISTINGS.extraListingCents)}/mo per extra listing), title core, main image and price locked; one full makeover a month (extra makeovers $${MAKEOVER.priceUsd}). ${statusLine("listing_copy", false)}`,
  `[Rocco Logs](${url}/logs): ${LOGS_PRICE.monthly} per account/mo, minimum ${LOGS.minSeats}. Read-only change log across Rocco, Amazon's own ad history, a daily listing check and tools used through Claude. Setup: ${url}/logs/setup.`,
  `[Launch kit](${url}/launch): ${KIT_PRICE} once. Listing copy, listing images, A+ page, a 90-day plan and a pre-ship checklist for one new product; images download today.`,
  `[Amazon tactics library](${url}/tactics): ${TACTICS_PRICE.monthly}/mo or ${TACTICS_PRICE.annual}/yr, some tactics free. Tactics for brands, resellers, agencies and vendors, each with steps, maths, proof level, source and a prompt to run it in Claude.`,
  `[A+ skill](${url}/aplus-skill): $${MAKEOVER.priceUsd} per listing, used inside Claude. ${statusLine("aplus", false)}`,
  `[AI shopping check](${url}/tools/ai-shopping-check): free. The questions shoppers ask AI assistants about a product and which ones the listing answers, with the exact words; with Amazon connected, also the empty product details AI reads.`,
  `[Data policy](${url}/data-policy): what Rocco reads, stores, never does, and how to delete it.`,
];

/** The whole block as Markdown lines. */
export const factsBlock = (url: string): string[] => [
  `> ${FACTS_ABOUT}`,
  "",
  "Plans (USD):",
  ...PLAN_LINES.map((l) => `- ${l}`),
  "",
  FACTS_TECH,
  "",
  honestStatus(),
];
