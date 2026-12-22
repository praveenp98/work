import { honestStatus, statusLine } from "./status";
import { PLAN_LINES } from "./facts";
import { PLAN, PRICE, RESELLER_PRICE } from "./pricing";
import { BRAND_ADS_LIMITS, brandAdsLong } from "./brand-ads-copy";
import { SITE } from "./site";

/**
 * Help center (/help): one article per question customers actually ask (docs/SUPPORT.md lists the predicted tickets).
 * Plain, exact steps. Server-rendered with FAQPage JSON-LD, listed in the sitemap, llms.txt and /llms-full.txt so
 * Claude, ChatGPT, Perplexity and Google can read and quote them. Update when a flow changes.
 */
export interface HelpArticle {
  slug: string;
  section: "Getting started" | "Daily work" | "Team & reminders" | "Billing" | "Trust & safety" | "Troubleshooting";
  q: string;
  short: string; // the direct answer, 1-3 sentences
  steps?: string[];
  more?: string[];
  updated: string;
}

const U = "2026-11-22";
const G = PLAN.guaranteeDays;

export const HELP: HelpArticle[] = [
  // Getting started
  {
    slug: "what-happens-after-i-pay", section: "Getting started", updated: U,
    q: "What happens after I hire Rocco?",
    short: "You land on your Rocco page and connect Amazon (about 2 minutes). Rocco starts reading right away; your first jobs usually show up within a few hours, sometimes minutes.",
    steps: ["Pay on the secure Dodo checkout (yearly or monthly).", "You're sent back to your Rocco page. Tap Connect Amazon.", "Sign in to Seller Central (Amazon's own page), then pick your Amazon Ads account on the second step.", "Wait on the page: it opens today's jobs by itself when the first data is in."],
    more: ["Amazon keeps sending older history for a day or two in the background. Rocco only needs the last 30 days to start.", "Bookmark your Rocco page, or sign in with Google at rocco.works any time to get back to it."],
  },
  {
    slug: "connect-amazon", section: "Getting started", updated: U,
    q: "How do I connect Seller Central and Amazon Ads?",
    short: "Tap Connect Amazon on your Rocco page and sign in on Amazon's own page with the Seller Central primary user (or a user with all permissions), then choose your Amazon Ads account. Rocco never sees your password.",
    steps: ["Open your Rocco page and tap Connect Amazon.", "Choose your marketplace and sign in to Seller Central as the primary user (or a user with full permissions).", "On the second step, sign in to Amazon Ads and pick the advertising account for that brand.", "You come back to Rocco automatically. That's it."],
    more: ["The connection runs through DataDoe, an Amazon-approved data partner. Rocco reads reports through it and makes only the changes you approve.", "Several brands or marketplaces? Use \"+ Connect another Amazon account\" at the bottom of your dashboard. Each one gets its own tab."],
  },
  {
    slug: "skip-amazon-ads", section: "Getting started", updated: U,
    q: "Do I need to connect Amazon Ads?",
    short: "Seller Central alone gives you restock, listing and Buy Box jobs. The ad jobs (blocking wasted searches, bids, budgets, new exact campaigns) need Amazon Ads. Skipped it? Tap \"Connect Amazon Ads\" next to the account on your Rocco page any time.",
  },
  {
    slug: "first-jobs-not-showing", section: "Troubleshooting", updated: U,
    q: "I connected Amazon but don't see any jobs yet",
    short: "Amazon sends the first reports in batches, so it can take a few hours after connecting. Your Rocco page keeps checking and opens your jobs by itself; you can also tap Check now (once an hour).",
    steps: ["Keep the Rocco page open, or come back later: it refreshes when data lands.", "Tap Check now to ask for the latest reports (once an hour).", "Still nothing after 24 hours? Make sure you connected Amazon Ads too (step two of Connect). Without Ads, there are no ad jobs.", "Then email human@rocco.works with your brand name."],
  },
  {
    slug: "connect-errors", section: "Troubleshooting", updated: U,
    q: "Amazon sign-in failed or said I don't have permission",
    short: "Sign in as the Seller Central primary user, or a user with all permissions, and pick the Amazon Ads account on the second step. If you closed the window early, nothing changed: tap Connect Amazon again for a fresh link.",
    steps: ["\"Doesn't have full permissions\": ask the account owner to connect, or give your user all permissions in Seller Central → Settings → User Permissions.", "\"Link was already used or expired\": tap Connect Amazon for a new one. Links are single use.", "\"Ads didn't connect\": tap Connect Amazon again and choose your Ads account on the second step.", "\"Already connected to another Rocco\": that account belongs to a different team. Email human@rocco.works from the owner's email and we'll move it."],
  },
  // Daily work
  {
    slug: "what-approve-does", section: "Daily work", updated: U,
    q: "What happens when I tap Approve?",
    short: "Rocco checks the change with Amazon first (a dry run), then makes it in your account, logs it in your change log, and measures the result once the data is in (7 days for a blocked search, 14 for bids, budgets and new campaigns). Nothing changes until you approve.",
    steps: ["Tap Approve on a job (or Approve all).", "Rocco dry-runs each change with Amazon. If Amazon would reject it, nothing is sent and you see why.", "The change is made and logged with who approved it.", "Once the data is in (7 days for a blocked search, 14 for bids, budgets and new campaigns), the change log shows whether it worked, using your real numbers."],
    more: ["Ads Rocco can change: negative keywords, bids, daily budgets, new exact-match campaigns from proven searches, campaign names, portfolios, pausing idle campaigns and pausing ads for products that are out of stock.", "Seller Central: one-tap restock (Rocco creates the FBA shipment plan; you box and ship), backend search terms, title and bullets, and fixes for the issues Amazon flags on a listing. Full details: rocco.works/help/listing-changes and rocco.works/help/what-rocco-does-not-do."],
  },
  {
    slug: "skip-a-fix", section: "Daily work", updated: U,
    q: "What does Skip do, and why does Rocco ask why?",
    short: "Skip hides the fix and asks one tap: already done, not my strategy, too risky, numbers look off, or not now. Rocco learns from it: say \"not my strategy\" twice for a kind of fix and it stops suggesting it.",
  },
  {
    slug: "how-results-are-measured", section: "Daily work", updated: U,
    q: "How does Rocco measure if a change worked?",
    short: "About a week after a change, Rocco compares the same target's numbers before and after (spend, sales, ACoS, clicks) from your own reports, and marks it worked, no effect, worse, or needs more data. Estimates are labeled as estimates until they're measured.",
  },
  {
    slug: "tidy-campaigns", section: "Daily work", updated: U,
    q: "What does Tidy your campaigns do?",
    short: "It scans your campaigns and proposes one naming system (SP | Product | Targeting | Keyword), one portfolio per product, and pausing campaigns with no impressions in 30 days. You preview every change, pick what to apply, and can undo it.",
  },
  {
    slug: "change-log", section: "Daily work", updated: U,
    q: "Where can I see everything Rocco changed?",
    short: "Your change log (dashboard → Change log) lists every change: what, when, who approved it and where, and the result once the data is in. \"Before Rocco\" shows what was changed in your ads before you hired Rocco, from Amazon's own history.",
  },
  {
    slug: "what-rocco-does-not-do", section: "Daily work", updated: U,
    q: "What doesn't Rocco do?",
    short: "Rocco doesn't change your main image, run coupons, deals or promotions in Amazon, change Sponsored Brands campaigns you built yourself, or do Sponsored Display. Hire Rocco doesn't change prices (Rocco Reseller can, inside your min and max). For those it tells you exactly what to do in Seller Central. With your approval, Hire Rocco does update backend search terms, title, bullets and product details, sends A+ pages (text and images) for Amazon's review, and puts images it made into listing image slots 2 to 7. Ask Rocco only answers questions about your Amazon business.",
    more: [
      "Main image: never changed. Images Rocco makes go into listing slots 2 to 7 only, after you approve them (Images in the menu). You can also download them and add them yourself.",
      "A+ pages: Rocco makes the images, crops them to Amazon's modules and sends the whole page (text and image modules) for Amazon's review after you approve. Undo puts your previous A+ page back.",
      "Prices: Hire Rocco doesn't change prices. Rocco Reseller can match a lost Buy Box or drop an aged-stock price, inside the min and max you set and only after you approve.",
      "Restock: Rocco creates the FBA shipment plan in Amazon; you box and ship.",
      `Sponsored Brands (Hire Rocco and Rocco Agency, Brand ads in the menu): ${brandAdsLong()} ${BRAND_ADS_LIMITS} Honest status: the Sponsored Brands requests passed Amazon's dry-run checks but have not yet run on a live customer account.`,
      honestStatus(),
    ],
  },
  {
    slug: "autonomy", section: "Daily work", updated: "2026-11-24",
    q: "Can Rocco make changes without me approving each one?",
    short: "Only if you choose it. Dashboard → How much I do on my own: 1) Approve every move (default), 2) Inside guardrails: Rocco makes money-saving changes himself each morning (blocks wasted searches, lowers bids, cuts losing budgets), 3) Fully autonomous: every one-tap change, raises too. New campaigns and restock always wait for you.",
    steps: ["Open your Rocco → Goals card → How much I do on my own.", "Pick a level and tap Save goals.", "Each morning's message says what was made on its own; every change is in the change log with one-tap undo."],
    more: ["Guardrails always apply: bids move at most ±20% per step, at most 25 automatic changes a day, things your team skipped twice never auto-apply.", "Switch back to Approve every move anytime."],
  },
  {
    slug: "undo-a-change", section: "Daily work", updated: "2026-11-24",
    q: "How do I undo a change Rocco made?",
    short: "Change log → ↩ Undo on the change. Bids and budgets go back to their old value in Amazon right away. Negatives and new campaigns show exact steps to reverse them by hand. Title, bullet and search-term edits have one-tap undo on the product's Listing panel, and Tidy changes on the Tidy page. You can also tick \"Undo automatically if it got worse\" in the Goals card.",
    steps: ["Open your Rocco → Change log.", "Tap ↩ Undo next to the change and confirm."],
    more: ["Automatic undo runs after the 7-day check, only for changes that made things worse, and says so in the log.", "Can't be undone in one tap: a removal order, a submitted A+ module and an attribute fix for a listing issue. Rocco says so before you approve them."],
  },
  {
    slug: "which-ai", section: "Trust & safety", updated: "2026-11-24",
    q: "Which AI does Rocco use?",
    short: "Anthropic's Claude Opus 5.5. It reads your account's numbers, ranks today's jobs and writes the reason for each, answers your questions on the dashboard, iMessage, WhatsApp and Slack, and reads screenshots you send. The money math (bid limits, break-even, budget caps, restock quantities) runs on fixed, tested rules, so the AI never invents a number, and changes only happen when you approve them (or inside the autopilot level you chose). It's on every plan; no AI subscription of your own needed.",
    more: ["Rocco only answers Amazon questions (it's scoped to your account and Amazon selling).", "Your data is sent to the model only to answer you and rank your jobs; it isn't used to train models (Anthropic's API terms)."],
  },
  {
    slug: "profit-per-product", section: "Daily work", updated: "2026-11-25",
    q: "How does Rocco show profit per product?",
    short: "Your Rocco page → Products & profit. For each product over the last 30 days: sales, units, Amazon fees, ad spend, your product cost, profit, margin and break-even ACoS. Profit comes from Amazon via DataDoe with fees, refunds and ad spend already netted. Add your cost per unit once (and inbound shipping per unit if you like); Rocco applies it back 6 months.",
    steps: ["Open Products & profit from your Rocco page.", "Products marked 'before cost' need a cost: type the cost per unit (and shipping per unit) and tap Save product costs.", "Profit updates with the next data pull (tomorrow morning, or Check connection now)."],
    more: ["Break-even ACoS = margin before ads. Bids and budgets above it lose money on every sale.", "Profit counts shipped orders, so the last day or two fill in as orders ship."],
  },
  {
    slug: "listing-changes", section: "Daily work", updated: "2026-11-25",
    q: "Can Rocco change my listings and A+ content?",
    short: "Yes, on Hire Rocco, with your approval, from Products & profit → Listing. Rocco adds words from searches that already sell to your backend search terms (one tap), lets you edit the title and bullets with suggestions (one-tap save), fills empty product details AI shopping assistants read (AI shopping in the menu), fixes the issues Amazon flags on a listing, makes a full A+ page (text and images) you approve before it goes to Amazon's review, and can put images it made into listing image slots 2 to 7. Amazon checks every change before it goes live, and title, bullet and keyword changes can be undone in one tap. It never changes your main image.",
    steps: ["Products & profit → Listing → next to a product.", "Backend search terms: review the before/after, then Update search terms in Amazon.", "Title and bullets: edit the text (Rocco shows which selling words are missing), then Save. Change one thing at a time on your best sellers and give it two weeks.", "A+: Draft A+ with Rocco, edit every word, Send to Amazon for review (usually within 7 days)."],
    more: ["Needs DataDoe's Listings and A+ actions switched on and the account connected with read & write access.", "A+ needs Brand Registry. Putting a new A+ page on a product that already has one replaces it after your yes; Undo puts the previous one back.", "Images go into slots 2 to 7 (your main image is never touched); you can also download them.", "Attribute fixes for listing issues can't be undone automatically; Amazon validates the value first.", `${statusLine("listing_copy", false)} ${statusLine("aplus", false)}`],
  },
  {
    slug: "set-your-strategy", section: "Daily work", updated: "2026-11-24",
    q: "How do I tell Rocco my strategy?",
    short: "Right after you connect Amazon (while the first data loads), Rocco asks for your strategy: what matters most (profit, balance or growth), target ACoS, margin before ads (sets break-even), a monthly ad budget limit, what never to cut, products with a different goal, how much Rocco does on its own, and anything it should know. It says the plan back in plain English, and every job follows it.",
    steps: ["On your Rocco page, find \"You set the strategy. I do the work.\" (or \"Set my strategy\" on the dashboard).", "Pick the main goal; the target ACoS fills in (change it if you like).", "Optional: margin, budget limit, never-cut words (brand name, brand-defense or launch campaigns), product exceptions, notes.", "Tap Set my strategy. Your plan shows on the dashboard; tap Edit any time."],
    more: ["Budget limit: Rocco won't propose budget raises that push total daily budgets past it, even for winners. It tells you instead.", "Never cut: searches and campaigns containing these words are never blocked or cut.", "Your notes are read by Rocco before every answer, in the app and by text."],
  },
  {
    slug: "goals-per-product", section: "Daily work", updated: "2026-11-24",
    q: "Can I set different goals for different products?",
    short: "Yes. Goals card → Goal per product: pick a word from the product's campaign names and choose Profit (target ACoS −20%), Balance, or Growth (+30%, to buy rank). Rocco's bids, harvests, budgets and result checks follow it.",
    more: ["Tip: Tidy your campaigns first so every campaign name contains the product."],
  },
  {
    slug: "budget-alerts", section: "Daily work", updated: "2026-11-24",
    q: "What's the midday budget alert?",
    short: "Around 1 PM in your marketplace, if a profitable campaign is on pace to run out of budget hours before midnight, Rocco messages your team (iMessage, WhatsApp or Slack) with the campaign, spend so far, when it runs dry and its ACoS. One message per account per day, only if reminders are on.",
  },
  {
    slug: "placements-pacing-schedules", section: "Daily work", updated: "2026-12-05",
    q: "What are the placement, budget pacer and schedule jobs?",
    short: "Three ad jobs on Hire Rocco and Rocco Agency, from your Amazon Ads data. Placements: raises the top-of-search or product-page bid adjustment where it converts under your target, lowers it where it's above break-even, at most 20 points a step (never above 900% or below 0%). Budget pacer: a profitable campaign that hits its daily budget on many days gets up to +30%, inside your monthly ad budget limit. Day-of-week schedule: when some weekdays convert clearly better, an Amazon budget rule adds 20% budget on those days for 8 weeks. Each one you approve, it's checked with Amazon first, logged, and Undo puts it back.",
    more: [
      "Honest limits: the pacer works from daily totals, so it knows a campaign ran out of budget, not the hour (unless Amazon's hourly data is on for your account). The schedule is by day of week; it adds hours only with that hourly data.",
      "Placements need your connected account's current placement settings to be one tap. From an uploaded placement report the change is given in points and you make it in Campaign Manager.",
      "One placement change per campaign per day, so each result is measured on its own.",
      "The dashboard also splits your ad spend into branded searches (your brand's own words) and everything else, with an ACoS for each and the non-branded share of ad sales.",
      "Every wasted-search block says the line it used: your conversion rate as clicks per order, and 2× that with no order (never under 10 clicks).",
      "Honest status (Dec 5): placement and budget-rule changes pass Amazon's dry-run check first, but haven't yet been run on a live customer account. The pacer sends the same budget change as the regular budget job.",
    ],
  },
  // Team & reminders
  {
    slug: "add-teammates", section: "Team & reminders", updated: U,
    q: "How do I add my team or hand Rocco to someone else?",
    short: "Dashboard → Your team → type their email → Add, and send them the message shown. They sign in with Google using that email and land on the same Rocco. To hand over: once they've signed in, tap Make owner.",
    steps: ["Owner: add the teammate's email in Your team.", "Teammate: rocco.works → Sign in → Google with that email.", "Hand over: tap Make owner next to them. You stay on as a member (and can leave).", "Remove someone: tap Remove. Rocco also makes a new private link so their copy stops working."],
    more: ["Members see and approve jobs, ask Rocco, and see the change log. Only the owner manages people.", "Billing stays on the card that paid."],
  },
  {
    slug: "reminders-and-approve-by-text", section: "Team & reminders", updated: U,
    q: "How do reminders on iMessage, WhatsApp or Slack work?",
    short: "Pick where (iMessage, WhatsApp or Slack), how often (mornings with work, or Mondays) and what the message says: a one-line nudge to come look (recommended), today's top 3 jobs, or approve by text. No work that day means no message.",
    steps: ["On your Rocco page, open \"Ping me\" (or \"Nudge me when there's work\").", "Choose where, how often and what the message says. A live preview shows the exact message.", "Tap Save & connect and send the first message from your phone (iMessage/WhatsApp), or add Rocco to Slack.", "Approve by text unlocks after you've reviewed your jobs on the site once, so you never approve something you haven't seen."],
    more: ["Turn reminders off any time on your Rocco page, or reply STOP."],
  },
  {
    slug: "ask-rocco-by-text", section: "Team & reminders", updated: U,
    q: "Can I text Rocco questions on iMessage, WhatsApp or Slack?",
    short: "Yes. Text Rocco like you'd text your Amazon manager: \"why did sales drop yesterday?\", \"is the 3-pack about to stock out?\", \"what's wasting money in Kitchen – Exact?\". Rocco answers in seconds from your connected account's real numbers, reads screenshots you send, and when a fix fits, gives you its code so you can reply YES.",
    steps: ["Connect once: on your Rocco page open \"Ping me\", pick iMessage or WhatsApp and send the first message from your phone, or tap Add to Slack.", "Ask anything about your Amazon account in plain words. In Slack, @Rocco in a channel or DM Rocco.", "Send a screenshot of Seller Central, Amazon Ads or another tool and Rocco reads the numbers off it.", "To approve a suggested fix, reply YES and its code (e.g. YES G1). Rocco makes the change in Amazon and checks whether it worked."],
    more: ["Rocco only answers Amazon questions and never invents numbers: if the data isn't connected yet, it says what it needs.", "A chat reply never changes your account by itself. Only a YES with a code does, and only once approve by text is on.", "Everyone on your team can text Rocco; every approval is logged with who sent it."],
  },
  // Billing
  {
    slug: "plans-and-pricing", section: "Billing", updated: "2026-12-22",
    q: "How much does Rocco cost?",
    short: `Hire Rocco: ${PRICE.line} It covers your whole team and 3 Amazon accounts (each marketplace counts as one); each extra account is +$49 a month.`,
    more: ["The price is flat: the same for every team, whatever you spend on ads.", `Every plan and price: ${SITE.url}/pricing.`, ...PLAN_LINES.slice(1)],
  },
  {
    slug: "rocco-reseller", section: "Billing", updated: "2026-12-03",
    q: "What is Rocco Reseller, and how is it different from Hire Rocco?",
    short: `Rocco Reseller is the smaller plan for arbitrage (online and retail) and wholesale sellers: ${RESELLER_PRICE.line} It covers your stock and prices: Buy Box lost alerts with a one-tap price match inside the min and max you set, aged stock before storage fees (one-tap price drop or removal), one-tap restock, out of stock and stranded alerts, profit per SKU, a sourcing check (paste ASINs and your buy cost to see fees, Buy Box price, profit and ROI) and a daily text.`,
    steps: ["Open rocco.works/reseller and pick yearly or monthly.", "Sign up with Google and pay on the secure Dodo checkout.", "Connect Seller Central (Amazon's own sign-in). Amazon Ads is not needed.", "Each morning, approve the price and stock jobs you want; Rocco makes them in Amazon."],
    more: ["Not included (that's Hire Rocco): ad jobs and ad autopilot, listing copy, A+ and listing images, Tidy campaigns and the Actions studio. Upgrade any time from your dashboard: paying for Hire Rocco switches the whole team over.", "Hire Rocco includes everything in Rocco Reseller: Buy Box price match, aged stock and the sourcing check (Sourcing in the dashboard menu, under More on phones), on top of the ad, listing and A+ work.", "It is not a repricer: it doesn't change prices every few minutes, and every price change waits for your approval. It doesn't find products to source for you. It uses Amazon's official data only."],
  },
  {
    slug: "refund", section: "Billing", updated: U,
    q: "How do I get a refund?",
    short: `${G}-day money-back guarantee: if you don't like the fixes Rocco gives you in your first ${G} days, email human@rocco.works from the email you paid with and you get a full refund. No call, no forms.`,
    more: [`Why ${G} days: Rocco measures each change about a week after it is made, so you see at least one measured result before you decide.`],
  },
  {
    slug: "cancel", section: "Billing", updated: U,
    q: "How do I cancel?",
    short: "Use the link in your Dodo receipt email, or email human@rocco.works from the email you paid with. You won't be charged again and Rocco keeps working until the end of the period you paid for.",
  },
  {
    slug: "invoice", section: "Billing", updated: U,
    q: "Where's my invoice or receipt?",
    short: "Dodo Payments emails a receipt after every payment, with an invoice you can download. Need it with a company name or tax ID? Reply to that email or write to human@rocco.works.",
  },
  {
    slug: "rocco-agency", section: "Billing", updated: "2026-12-03",
    q: "What is Rocco Agency, and how are accounts counted?",
    short: "Rocco Agency is for Amazon ads freelancers and agencies running 10 or more client accounts. It's priced per Amazon account per month: 10+ accounts $149 billed yearly ($179 monthly), 25+ $119 ($143), 50+ $99 ($119). Minimum 10. Each Seller Central account in each marketplace counts as one. Everything in Hire Rocco is included on every account, plus one agency login, named approvals and a client report per account.",
    steps: ["Open rocco.works/agency, pick how many accounts and yearly or monthly.", "Sign in with Google and pay on the secure Dodo checkout.", "Connect each client's Amazon with Amazon's own sign-in and add your teammates by email.", "Account in your dashboard shows N of M accounts used. Need more? Add 5, 10 or 25 accounts there."],
    more: ["Adding accounts is a second Rocco Agency subscription on the same billing period, priced at the tier of your new total. Your first subscription keeps its price.", "Set your agency's name on the Account page and it shows as \"Prepared by\" on each client's report (Report tab, Print → Save as PDF).", "Rocco is self-serve software: no onboarding or strategy calls. Ad changes are Sponsored Products, plus new Sponsored Brands ads Rocco builds (no Sponsored Display); live changes are verified in the US so far. Same 14-day money-back guarantee."],
  },
  // Trust & safety
  {
    slug: "is-it-safe", section: "Trust & safety", updated: U,
    q: "Is it safe to connect my Amazon account?",
    short: "You sign in on Amazon's own page; Rocco never sees your password. Data comes only from Amazon's official APIs (no scraping). Nothing changes without your approval unless you switch on autopilot (Inside guardrails or Fully autonomous) yourself; every change is checked with Amazon first, logged and undoable, and there are daily safety limits on changes.",
    more: ["Remove access any time: Seller Central → Settings → User Permissions → Manage your apps, and in Amazon Ads → Settings → app access.", "Rocco is an independent tool, not affiliated with Amazon."],
  },
  {
    slug: "data-and-privacy", section: "Trust & safety", updated: U,
    q: "What data does Rocco keep?",
    short: "Only what it needs to find fixes and measure them: ads, sales, stock and campaign reports from your account, the changes you approved and their results. It isn't sold or shared. Delete everything by emailing human@rocco.works.",
  },
  // Troubleshooting
  {
    slug: "sign-in-problems", section: "Troubleshooting", updated: U,
    q: "I can't get back to my Rocco or Google sign-in loops",
    short: "Go to rocco.works → Sign in → choose the Google account you signed up with. If you land on an empty Rocco, you used a different Google account: sign out and pick the right one.",
    steps: ["Safari: allow pop-ups/cookies for rocco.works, or try Chrome.", "Joined as a teammate? Use exactly the email the owner added.", "Still stuck? Email human@rocco.works from your signup email."],
  },
  {
    slug: "approve-failed", section: "Troubleshooting", updated: U,
    q: "An approval failed. What now?",
    short: "Rocco checks every change with Amazon first, so a failed approval means nothing was changed. The job shows Amazon's reason and the exact manual steps. Common causes: the campaign or keyword was changed or archived since this morning, or Amazon needs you to reconnect.",
    steps: ["Read the reason on the job card.", "If it says reconnect: tap Reconnect on your dashboard (same account and history).", "Otherwise make the change by hand with the steps shown, or wait for tomorrow's fresh jobs."],
  },
  {
    slug: "currency-and-marketplaces", section: "Troubleshooting", updated: U,
    q: "Which marketplaces work?",
    short: "Rocco connects and reads every Amazon marketplace DataDoe supports (US, Canada, Mexico, UK, Germany, France, Italy, Spain, India, Japan, Australia and more). Changes in Amazon have been verified live in the US so far; other marketplaces are in early access. Connect each one; each gets its own tab and shows money in that marketplace's currency.",
  },
  {
    slug: "remove-or-swap-account", section: "Daily work", updated: U,
    q: "How do I remove or swap an Amazon account?",
    short: "Dashboard → Amazon accounts → Remove (owner only). Rocco stops reading it; its change log stays. Removed within a day of connecting (wrong account)? The slot frees right away. Otherwise it frees after 30 days. Need another slot now? Add an account for $49/month.",
  },
];

export const helpBySlug = (slug: string) => HELP.find((h) => h.slug === slug);
export const HELP_SECTIONS: HelpArticle["section"][] = ["Getting started", "Daily work", "Team & reminders", "Billing", "Trust & safety", "Troubleshooting"];

/** One article as plain Markdown (for /llms-full.txt and AI assistants). */
export function helpMarkdown(h: HelpArticle, base: string): string {
  return [`## ${h.q}`, `${base}/help/${h.slug}`, "", h.short, ...(h.steps?.length ? ["", ...h.steps.map((s, i) => `${i + 1}. ${s}`)] : []), ...(h.more?.length ? ["", ...h.more.map((m) => `- ${m}`)] : [])].join("\n");
}
