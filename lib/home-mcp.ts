import { SITE } from "./site";

/**
 * Home page v3 (Dec 23, 2026): Rocco is pitched as one product, an MCP connector for Claude and ChatGPT, after
 * Praveen's review against letlena.com. Content only; the page is app/page.tsx. Every claim here must be true today:
 * - "By hand" times are Veen's estimates from managing Amazon ad accounts, labelled as such on the page.
 * - Chats use the made-up example account (Oakline Kitchen, the same as lib/demo-seed.ts) and say so.
 * - The comparison only states what Amazon's plugin listing says (lib/compare.ts, checked Dec 22).
 */
export const SETUP_PROMPT = `Set up Rocco, my Amazon manager. Read ${SITE.url}/setup.md and walk me through it.`;
export const CONNECTOR_URL = `${SITE.url}/mcp/login`;

/**
 * Every product as a prompt you paste into Claude (Praveen, Dec 23: "put this prompt in Claude and get it done").
 * `where` must stay true: "claude" = the connector does it end to end today (tools in lib/mcp); "steps" = Claude finds
 * it and gives the exact steps, the change itself stays with you or the dashboard; "dashboard" = in your Rocco
 * dashboard today, not yet a connector tool. `byHand` is Veen's estimate from managing Amazon accounts (labelled).
 */
export type Where = "claude" | "steps" | "dashboard";
export type Product = { id: string; ic: string; name: string; prompt: string; byHand: string; handMins: number; does: string; where: Where; tools: string[]; group: "Ads" | "Listings" | "Account" };
export const PRODUCTS: Product[] = [
  { id: "waste", ic: "✂️", group: "Ads", name: "Cut wasted spend", prompt: "Rocco, find the searches that got clicks and no orders in the last 30 days and prepare the negatives. Show me the list before you change anything.", byHand: "45 min", handMins: 45, does: "Reads 30 days of search terms, lists every search wasting money, adds the negatives after your yes.", where: "claude", tools: ["todays_jobs", "prepare_changes", "make_changes"] },
  { id: "bids", ic: "🎯", group: "Ads", name: "Fix bids and budgets", prompt: "Rocco, which bids and budgets should change today to hit my target ACoS? Keep every change within 20% and tell me why for each.", byHand: "1 hr", handMins: 60, does: "Bids down where you overpay, up where you win, budgets moved to campaigns that sell. Capped at ±20%.", where: "claude", tools: ["todays_jobs", "prepare_changes", "make_changes"] },
  { id: "winners", ic: "🌱", group: "Ads", name: "Turn winning searches into campaigns", prompt: "Rocco, which searches sell well enough for their own exact campaign, and which popular searches fit my products that I don't bid on yet? Build the campaigns after I approve.", byHand: "1.5 hr", handMins: 90, does: "Exact campaigns from proven searches, and a rank campaign for Brand Analytics searches you're missing.", where: "claude", tools: ["todays_jobs", "make_changes"] },
  { id: "deep", ic: "🔬", group: "Account", name: "Run a deep analysis", prompt: "Rocco, give me a deep analysis of the last 30 days: what changed, which changes helped or hurt, where the money goes, and the three things to do this week.", byHand: "2 hr", handMins: 120, does: "Every change judged after 7 or 14 days, trends per brand, and the next three moves ranked by money.", where: "claude", tools: ["rocco_brief", "account_log_summary", "todays_jobs"] },
  { id: "morning", ic: "☀️", group: "Account", name: "The morning check", prompt: "Rocco, what needs my attention today? Rank it by money at stake.", byHand: "1 hr", handMins: 60, does: "Ads, stock and listings checked, today's jobs ranked, the reason for each.", where: "claude", tools: ["todays_jobs"] },
  { id: "log", ic: "📜", group: "Account", name: "See every change, from every tool", prompt: "Rocco, what changed in my Amazon account this week, who or what changed it, and is anything unusual?", byHand: "1 hr", handMins: 60, does: "One log for Rocco, Amazon's own connectors and other tools, with changes nobody claimed flagged.", where: "claude", tools: ["account_log", "account_log_summary"] },
  { id: "listing", ic: "✍️", group: "Listings", name: "Rewrite a listing from the searches that sell", prompt: "Rocco, rewrite my best seller's title and bullets from the searches that already sell it. Show old and new side by side.", byHand: "2 hr", handMins: 120, does: "3 titles, 5 bullets and search terms. Amazon checks them first; Undo keeps the old text.", where: "claude", tools: ["listing_copy_draft", "listing_copy_publish", "listing_undo"] },
  { id: "aplus", ic: "🖼️", group: "Listings", name: "Make a full A+ page", prompt: "Rocco, make an A+ page for my best seller that looks like my website: <link>. Show me the whole page before it goes to Amazon.", byHand: "1–2 days", handMins: 180, does: "10 images in 5 sections, planned from your listing, shown in the chat, published after your yes.", where: "claude", tools: ["aplus_plan", "aplus_make_images", "aplus_publish"] },
  { id: "calendar", ic: "🗓️", group: "Listings", name: "Plan this month's listing updates", prompt: "Rocco, what should change on my best sellers' listings this month: rising searches, the season coming up, words my listings miss?", byHand: "1.5 hr", handMins: 90, does: "A monthly plan per product; bullets and search terms updated after your yes, checked after 14 and 28 days.", where: "claude", tools: ["listing_calendar", "listing_month_prepare", "listing_month_publish"] },
  { id: "ai", ic: "🤖", group: "Listings", name: "Get found by AI shopping assistants", prompt: "Rocco, does my listing answer the questions shoppers ask AI shopping assistants? Score it and show me what to add.", byHand: "1 hr", handMins: 60, does: "A score out of 20, the exact words that answer each question, and the fixes.", where: "claude", tools: ["ai_shopping_check"] },
  { id: "launch", ic: "🚀", group: "Listings", name: "Launch a new product", prompt: "Rocco, I'm launching a new product. Give me the dated 90-day launch plan and the checklist before I ship.", byHand: "3 hr", handMins: 180, does: "Barcodes, Brand Registry, category approval, listing text and a Day 1–90 plan with a bid ceiling.", where: "claude", tools: ["launch_plan"] },
  { id: "restock", ic: "🚚", group: "Account", name: "Stay in stock", prompt: "Rocco, which products run out in the next 30 days, how much should I send, and should I ease their ads?", byHand: "45 min", handMins: 45, does: "Restock quantities and dates. Ads eased on low stock after your yes; the shipment itself stays with you.", where: "steps", tools: ["todays_jobs"] },
  { id: "buybox", ic: "🏆", group: "Ads", name: "Win back the Buy Box", prompt: "Rocco, which of my products lost the Buy Box, and why?", byHand: "1 hr", handMins: 60, does: "Which products lost it and what to check. The one-tap price match with your floor is in the dashboard (Rocco Reseller).", where: "steps", tools: ["todays_jobs"] },
  { id: "brandads", ic: "🎬", group: "Ads", name: "Brand video ads", prompt: "Rocco, make a Sponsored Brands video ad for my best seller from its product photo.", byHand: "1–2 days", handMins: 180, does: "Video from your product photo, Amazon's asset check, then the campaign. Early access, in the dashboard.", where: "dashboard", tools: [] },
];
export const WHERE_LABEL: Record<Where, string> = { claude: "Works in Claude today", steps: "Claude finds it, you make the change", dashboard: "In the dashboard today · coming to Claude" };

export type ChatLine = { who: "you" | "rocco"; text: string };
export type Chat = { id: string; verb: string; title: string; sub: string; lines: ChatLine[]; table?: { head: string[]; rows: string[][] }; log?: string[]; ask?: string };
/** Example account, made-up numbers. Tool names in `log` are the real connector tools (lib/mcp). */
export const CHATS: Chat[] = [
  {
    id: "checks", verb: "Rocco checks", title: "Every morning, the jobs that matter",
    sub: "Ask what needs you today. Rocco reads your ads, stock and listings and ranks the work by money at stake.",
    lines: [
      { who: "you", text: "Rocco, what needs my attention today?" },
      { who: "rocco", text: "12 jobs today on Oakline Kitchen. ACoS 30% against your 30% target, TACoS 6.3%. The three that matter most:" },
    ],
    table: { head: ["Job", "Why", "At stake"], rows: [["Restock Bamboo Board, Large", "Runs out in 9 days", "$530/mo"], ["Block 6 searches", "41 clicks, no orders", "$310/mo"], ["Exact campaign for 4 searches", "12 orders at 14% ACoS", "$640/mo"]] },
    log: ["todays_jobs · 12 jobs · read only"],
    ask: "Want me to prepare the first two?",
  },
  {
    id: "fixes", verb: "Rocco fixes", title: "Nothing changes until you say yes",
    sub: "Rocco lists exactly what will change in Amazon, waits for your yes, makes it, and keeps the old value for Undo.",
    lines: [
      { who: "you", text: "Block the wasted searches." },
      { who: "rocco", text: "Here's exactly what changes: 6 negative exact keywords in “SP - Bamboo Board - Auto”. Nothing else is touched. Say yes and I'll make them." },
      { who: "you", text: "Yes." },
      { who: "rocco", text: "Done. 6 of 6 added and checked with Amazon. I'll judge them in 7 days. Say “undo N1” any time to put them back." },
    ],
    log: ["prepare_changes · N1 · 6 negatives", "make_changes · 6/6 ok · approved by you", "follow-up · in 7 days"],
  },
  {
    id: "remembers", verb: "Rocco remembers", title: "Every change, and whether it worked",
    sub: "Claude forgets between chats. Rocco keeps the receipts: what changed, who approved it, and the result.",
    lines: [
      { who: "you", text: "Did the bid changes from two weeks ago work?" },
      { who: "rocco", text: "Mostly. 14 days on, against the 14 days before:" },
    ],
    table: { head: ["Change", "Result", "Verdict"], rows: [["Bids down on 5 broad keywords", "ACoS 41% → 29%", "Helped"], ["Budget up on Brand campaign", "+18 orders, same ACoS", "Helped"], ["Bid up on “wood cutting board”", "Spend +$62, 1 order", "Hurt"]] },
    log: ["rocco_brief · 3 results", "account_log · 2 changes by other tools"],
    ask: "Want me to put the “wood cutting board” bid back?",
  },
  {
    id: "writes", verb: "Rocco writes", title: "Listings from the searches that sell",
    sub: "Titles, bullets, search terms and A+ pages, written from your own sales data. Shown in the chat before anything goes to Amazon.",
    lines: [
      { who: "you", text: "Rewrite the bamboo board bullets from the searches that sell it." },
      { who: "rocco", text: "Three searches bring 71% of its orders and your bullets miss two of them: “cutting board with juice groove” and “large cutting board”. Here are 5 new bullets next to the old ones. Approve the ones you want." },
    ],
    log: ["listing_copy_draft · 5 bullets · changes nothing", "listing_copy_publish · after your yes"],
  },
];

/** Rocco vs Amazon's own plugin, from its listing (lib/compare.ts amazon-selling-partner-claude, checked Dec 22). */
export const VS_AMAZON: [string, boolean, boolean][] = [
  ["Seller Central data in Claude", true, true],
  ["Changes only after your yes", true, true],
  ["Amazon Ads: Sponsored Products and Brands", true, false],
  ["Blocks wasted searches, moves bids and budgets", true, false],
  ["A log of every change, from every tool", true, false],
  ["Checks whether each change worked", true, false],
];

export const HOME_FAQ: [string, string][] = [
  ["What is Rocco?", "Rocco is an MCP connector: you add it to Claude or ChatGPT, connect your Amazon account, and ask about your ads, stock and listings in the chat. Rocco reads your real numbers, prepares the fixes, makes them in Amazon after your yes, and remembers every change and whether it worked."],
  ["Do I need to know how to code?", "No. You paste one link into Claude's connector settings (or copy our setup prompt and Claude walks you through it), sign in with Google and connect Amazon."],
  ["Which AI tools does it work with?", "Claude (web, desktop and Claude Code) and ChatGPT, as a custom connector. You need your own Claude or ChatGPT plan."],
  ["How does Rocco reach my Amazon account?", "Through DataDoe, an Amazon-approved data partner, on Amazon's official Ads and Selling Partner APIs. No scraping, and Rocco never sees your Amazon password."],
  ["Can Rocco change things without my approval?", "No. Rocco lists exactly what will change and waits for your yes in the chat. The yes works once, for 15 minutes. Every change is logged with who approved it and can be undone."],
  ["What's free?", "Connecting, and the first look: today's jobs, the morning check and every read. You pay when you want Rocco to make changes."],
  ["Does it work with Amazon's own Claude plugin?", "Yes, use both. Amazon's Selling Partner plugin answers about Seller Central; Rocco adds your ads, the change log and the result checks, and can read the rows Amazon's plugin pulls."],
];
