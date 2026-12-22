import { SITE } from "./site";

/**
 * Claude prompts that replace the old "upload a report" free tools (Dec 22, 2026).
 * Sellers now ask Claude about their account instead of downloading spreadsheets, so each free tool page leads with
 * prompts to paste into Claude. Every prompt must work today with a tool Rocco ships:
 * - Rocco connector (signed in, /mcp/login): `todays_jobs`, `rocco_brief`, `account_log`, `keyword_watch` (read only
 *   on the free first look; writes need a plan and the seller's yes).
 * - Shared connector (no sign-in, /mcp): `analyze_report` checks rows another Amazon connector pulled
 *   (Amazon Ads API search terms and SP-API Sales & Traffic JSON are covered by lib/parsers/json.test.ts).
 */
export const CONNECTOR_SIGNED_IN = `${SITE.url}/mcp/login`;
export const CONNECTOR_SHARED = `${SITE.url}/mcp`;
export const SKILL_FILE = "/skills/rocco-amazon-check.zip";

export type ClaudePrompt = { label: string; text: string; needs: "rocco" | "shared"; tool: string };

export const AD_PROMPTS: ClaudePrompt[] = [
  {
    label: "Find the ad spend that never sells",
    needs: "rocco",
    tool: "todays_jobs",
    text: "Use Rocco to check my Amazon ads. Show me the search terms that spent money and never sold, the ones that cost more than my target ACoS, and the winning searches I don't target as exact yet. Put the most money first and give each fix its code. Don't change anything.",
  },
  {
    label: "Which bids to move, and by how much",
    needs: "rocco",
    tool: "todays_jobs",
    text: "Use Rocco to list today's bid changes for my Sponsored Products ads: the current bid, the new bid and why. Keep every change within 20% and skip anything with too few clicks to judge. Don't change anything yet.",
  },
  {
    label: "Am I winning my main searches?",
    needs: "rocco",
    tool: "keyword_watch",
    text: "Use Rocco's keyword watch: for my most important searches, am I getting more or less of the clicks and sales than in the weeks before? Tell me which ones are slipping and what to do about each.",
  },
  {
    label: "Already have another Amazon Ads connector in Claude?",
    needs: "shared",
    tool: "analyze_report",
    text: "Pull my Sponsored Products search term data for the last 30 days with my Amazon Ads connector. Then give those rows to Rocco's analyze_report and show me the findings: wasted spend, searches to block, winners to add as exact, and bid changes.",
  },
];

export const ACCOUNT_PROMPTS: ClaudePrompt[] = [
  {
    label: "This morning's check",
    needs: "rocco",
    tool: "todays_jobs",
    text: "Use Rocco to give me this morning's check of my Amazon account: stock about to run out, searches to block, bids, budgets that run out early, new campaigns worth starting, and listing problems. Most money at stake first, in plain words. Don't change anything.",
  },
  {
    label: "What changed, and did it work?",
    needs: "rocco",
    tool: "rocco_brief",
    text: "Use Rocco: which changes were made in my Amazon account in the last two weeks, and did each one help or hurt? Show the before and after numbers.",
  },
  {
    label: "What to do first this week",
    needs: "rocco",
    tool: "todays_jobs",
    text: "Use Rocco to pick the three things I should fix in my Amazon account this week, with the money at stake for each and exactly what would change in Amazon if I approve it.",
  },
  {
    label: "Using Amazon's Selling Partner connector?",
    needs: "shared",
    tool: "analyze_report",
    text: "Pull my sales and traffic by ASIN for the last 30 days with the Amazon Selling Partner connector. Then give those rows to Rocco's analyze_report and tell me which products get visits but don't sell, and what to check on each listing.",
  },
];
