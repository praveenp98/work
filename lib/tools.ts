/** Tool registry. Sitemap, llms.txt, nav and the tools index read from here. */
export interface ToolMeta {
  slug: string;
  name: string;
  short: string;
  description: string;
  free: string;
  paid?: string;
  live: boolean;
}

export const TOOLS: ToolMeta[] = [
  {
    slug: "account-check",
    name: "Amazon Account Check in Claude",
    short: "Ask Claude to check your whole account: ads, budgets, stock, listings.",
    description:
      "Free Amazon account check you run in Claude: turn on the Rocco connector, paste a prompt, and Claude reads your live account and lists what to fix across ads, budgets, stock, new campaigns and listings, most money first. Read-only until you approve a change.",
    free: "Copy-paste Claude prompts, the morning check, what changed and whether it worked",
    paid: "Every fix approved in one tap, made in Amazon and re-checked on real data",
    live: true,
  },
  {
    slug: "ad-roast",
    name: "Amazon PPC Audit in Claude",
    short: "Ask Claude which searches waste your ad money, and which bids to move.",
    description:
      "Free Amazon PPC audit you run in Claude: paste a prompt and Claude reads your live Sponsored Products ads through Rocco to find search terms that spend and never sell, winners to add as exact, and bids to change. No report downloads. Read-only until you approve a change.",
    free: "Copy-paste Claude prompts, wasted spend, searches to block, bid changes",
    paid: "Rocco makes the fixes you approve, logs them and checks the results",
    live: true,
  },
  {
    slug: "coupon-calculator",
    name: "Amazon Coupon Profit Calculator",
    short: "See what a Black Friday coupon really leaves you after fees.",
    description:
      "Free calculator for Amazon coupons: enter price, discount, cost and fees to see profit per unit, margin after the coupon, and the deepest discount you can afford before you lose money.",
    free: "Profit per unit, margin after coupon and fees, max safe discount",
    paid: "Per-SKU coupon plan with budget and setup steps",
    live: true,
  },
  {
    slug: "bfcm-surge-plan",
    name: "BFCM Surge Plan",
    short: "Day-by-day Black Friday budget and bid plan, with guardrails.",
    description:
      "Free Black Friday and Cyber Monday 2026 ad plan for Amazon sellers: enter your daily budget and ACoS targets to get budget, winner-bid and placement changes for every day from Nov 19 to Dec 2.",
    free: "Full 14-day schedule, CSV download, surge rules",
    live: true,
  },
  {
    slug: "breakeven-acos",
    name: "Breakeven ACoS Calculator",
    short: "The ACoS where your ads stop making money.",
    description:
      "Free breakeven ACoS and target ACoS calculator for Amazon sellers. Enter price and costs to get your breakeven ACoS, a profit-target ACoS and the max cost per click you can pay.",
    free: "Breakeven ACoS, target ACoS, max CPC",
    live: true,
  },
  {
    slug: "ai-shopping-check",
    name: "AI Shopping Check",
    short: "Does your listing answer what shoppers ask AI? Get your score out of 20.",
    description:
      "Free AI shopping check for Amazon listings: paste your product link and Rocco writes the 20 questions shoppers ask AI shopping assistants about your kind of product, shows which ones your listing answers (with the exact words), compares a competitor, and writes the missing answers.",
    free: "Score out of 20, every question with the words that answer it, competitor side by side, new bullets + A+ module + image lines",
    paid: "Every product checked with your real shopper searches, new bullets put live with your yes and Undo",
    live: true,
  },
];

export const liveTools = () => TOOLS.filter((t) => t.live);
export const toolBySlug = (slug: string) => TOOLS.find((t) => t.slug === slug);
