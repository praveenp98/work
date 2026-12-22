import { PLAN } from "./pricing";

/**
 * Comparison pages (/compare/<slug>): one entry per competitor. Prices are from public pages and listings, checked Nov 24,
 * 2026; most vendors don't publish exact prices, so every number says where it came from and readers are told to check.
 * Rule: say what they ARE (price, model, focus, who it's for). Never claim a competitor lacks a feature unless their own
 * site says so. Every page says plainly who should pick them instead (docs/OBJECTIONS.md, "Versus pages").
 * The doc's /compare/rocco-vs-<slug> URLs redirect here (next.config.ts). Dr. PPC has its own hand-built page (app/compare/dr-ppc).
 */
export interface Competitor {
  slug: string;
  name: string;
  url: string;
  kind: string; // one line: what it is
  price: string; // headline price, as published
  model: string; // how they charge
  trial?: string;
  bestFor: string;
  focus: string[]; // what they're known for (fair, positive)
  /** Estimated monthly cost at a monthly ad spend; null where the public price doesn't say. */
  monthlyAt: (adSpend: number) => number | null;
  pickThem: string[];
  pickRocco: string[];
  source: string; // where the numbers came from
  angle: string; // the H1
  sub: string; // the lede
}

export const CHECKED = "Nov 24, 2026";
const R = { monthly: PLAN.monthlyCents / 100, annual: PLAN.annualCents / 100 };
export const roccoYear = R.annual;

const commonRocco = [
  "You want one flat price that doesn't grow with your ad budget",
  "You want restock, Buy Box and suppressed listings handled next to ads",
  "You'd rather approve from iMessage, WhatsApp or Slack than log into a console",
];

export const COMPETITORS: Competitor[] = [
  {
    slug: "amazon-seller-assistant", name: "Amazon Seller Assistant", url: "https://sellercentral.amazon.com",
    kind: "Amazon's free AI assistant inside Seller Central: ask about account health, inventory, listings and compliance, and set automations that recommend or act after your approval.",
    price: "Free in Seller Central (US store first, per Amazon)",
    model: "Included with a seller account", trial: "No trial needed",
    bestFor: "Sellers who want help with account health, stock and listing problems inside Seller Central",
    focus: ["Built by Amazon, inside Seller Central", "Account health, inventory and compliance help", "Free, with automations you approve"],
    monthlyAt: () => 0,
    pickThem: ["Your main worries are account health, stock and listing compliance", "You want Amazon's own tool and nothing outside Seller Central"],
    pickRocco: ["You want your ads checked every morning too: searches to block, bids, budgets and new campaigns, judged on your ACoS target", "You want every change logged with who approved it, judged on real numbers after 7 or 14 days, and undoable", "You run several accounts, or want the same checks from Claude or ChatGPT"],
    source: "Amazon Seller Central announcements and third-party coverage of the agentic Seller Assistant (memory and automations, Sept 2026); checked Dec 22, 2026. Features roll out by store, so check Seller Central for yours",
    angle: "Seller Assistant looks after the account. Rocco runs the ads too.", sub: "Amazon's Seller Assistant is free and good at account health, stock and listing problems. Rocco works on the ads every morning, keeps money rules, logs and judges every change, and works from Claude or ChatGPT. Many sellers will use both.",
  },
  {
    slug: "amazon-selling-partner-claude", name: "Amazon's Selling Partner plugin for Claude", url: "https://sellercentral.amazon.com",
    kind: "Amazon's own connector and skills for Claude: ask about sales, listings, pricing, inventory, fees, FBA and orders, and approve the changes it drafts.",
    price: "Free during the beta (US sellers on a Professional plan, per Amazon)",
    model: "Free plugin; needs a Claude plan", trial: "Beta",
    bestFor: "US sellers who already use Claude and want Seller Central answers in the chat",
    focus: ["Made by Amazon, Amazon-hosted connector", "Sales, listings, inventory, FBA and fees in Claude", "Writes are previewed and need your approval"],
    monthlyAt: () => 0,
    pickThem: ["You want Seller Central data in Claude and your ads are handled elsewhere", "You want Amazon's own skills for listings, stock and FBA shipments"],
    pickRocco: ["You want your ads in the same chat: the plugin covers Seller Central, not Amazon Ads", "You want a memory of every change and whether it worked, not only answers in one chat", "Use both: Rocco's analyze_report can check the sales and traffic rows the plugin pulls"],
    source: "Amazon's Selling Partner plugin listing and skills (Claude plugin directory, launched Sept 23, 2026 at Amazon Accelerate) and third-party guides; checked Dec 22, 2026. Beta terms can change",
    angle: "Amazon's plugin answers about Seller Central. Rocco adds the ads and the memory.", sub: "Amazon's Selling Partner plugin brings Seller Central into Claude: sales, listings, stock and FBA. It doesn't cover Amazon Ads. Rocco adds the ad checks, a log of every change and a result check on each one, in the same chat. They work side by side.",
  },
  {
    slug: "helium-10-ads", name: "Helium 10 Ads (Adtomic)", url: "https://www.helium10.com",
    kind: "The ads tool inside the Helium 10 seller suite (formerly Adtomic).",
    price: "A Helium 10 plan (Platinum from ~$129/mo) + 2% of managed ad spend",
    model: "Suite subscription + % of ad spend", trial: "Free Helium 10 plan; Ads needs a paid plan",
    bestFor: "Sellers who already live in Helium 10 for product and keyword research",
    focus: ["Keyword research, product research and listing tools in one suite", "Rule-based and AI bidding for Sponsored ads", "Large education library and community"],
    monthlyAt: (s) => 129 + 0.02 * s,
    pickThem: ["You use Helium 10's research tools every day and want ads in the same login", "You want to write your own bid rules"],
    pickRocco: commonRocco,
    source: "Helium 10 knowledge base (2% management fee on managed spend) and 2026 pricing guides; which plans include Ads varies by source",
    angle: "Your Amazon manager, not another tab in a suite.", sub: "Helium 10 Ads adds 2% of your managed ad spend on top of a Helium 10 plan. Rocco is one flat price and runs ads and Seller Central for you, with your approval.",
  },
  {
    slug: "teikametrics", name: "Teikametrics", url: "https://www.teikametrics.com",
    kind: "AI ad optimization (Flywheel) for Amazon, Walmart and more.",
    price: "$179/mo ($149/mo yearly) up to $10K ad spend; higher tiers add 3% of spend over $10K",
    model: "Tiered subscription + % of ad spend above $10K", trial: "Free trial on the entry plan",
    bestFor: "Brands selling on Amazon and Walmart who want one ads optimizer",
    focus: ["Automated bidding across Amazon and Walmart", "Inventory-aware advertising", "Managed service tiers"],
    monthlyAt: (s) => (s <= 10000 ? 179 : 499 + 0.03 * (s - 10000)),
    pickThem: ["You sell on Walmart too and want both in one ads tool", "You want a managed-service option from the same company"],
    pickRocco: commonRocco,
    source: "teikametrics.com/pricing and their help center (tiers vary between pages)",
    angle: "Above $10K in ads, they take 3%. Rocco takes nothing.", sub: "Teikametrics is priced by ad spend, with 3% of spend over $10K on the bigger tiers. Rocco is a flat price, and it handles stock, Buy Box and listings next to ads.",
  },
  {
    slug: "perpetua", name: "Perpetua", url: "https://perpetua.io",
    kind: "Goal-based ad automation for Amazon and other retail media (part of Ascential).",
    price: "From ~$695/mo up to $10K ad spend, then a % of spend (estimates vary)",
    model: "Subscription tiered by ad spend", trial: "No free trial listed",
    bestFor: "Brands spending $10K+ a month across several retail media channels",
    focus: ["Goal-based campaigns (you set a goal, it manages bids)", "Multi-channel retail media", "Reporting for larger teams"],
    monthlyAt: (s) => (s <= 10000 ? 695 : null),
    pickThem: ["You run ads on several retailers and want one goal-based tool", "You have a larger team and budget", "You need DSP, AMC or enterprise support today"],
    pickRocco: commonRocco,
    source: "GetApp / Capterra listings and 2026 reviews; Perpetua doesn't publish a full price list",
    angle: "Goal-based ads, without the enterprise price.", sub: "Perpetua starts around $695 a month and scales with ad spend. Rocco is a flat price: you set the strategy, it does the daily work, and you approve every change.",
  },
  {
    slug: "scale-insights", name: "Scale Insights", url: "https://scaleinsights.com",
    kind: "Rule-based Amazon PPC automation priced by how many products you automate.",
    price: "$78/mo (5 ASINs) to $688/mo (100 ASINs)",
    model: "Flat, tiered by automated ASINs", trial: "30-day free trial",
    bestFor: "Hands-on PPC operators who like building their own rules",
    focus: ["Powerful custom bid rules", "Dayparting and placement controls", "Priced by ASIN count, not ad spend"],
    monthlyAt: () => null,
    pickThem: ["You enjoy writing and tuning your own bid rules", "You have a few ASINs and want the cheapest automation"],
    pickRocco: ["You want the decisions made for you, with the reason shown, instead of writing rules", "You want restock, Buy Box and listings handled next to ads", "You'd rather approve from your phone than manage rules"],
    source: "Scale Insights plan listings (May 2026 snapshot) and 2026 reviews",
    angle: "Rules you write vs a manager who decides.", sub: "Scale Insights is great if you want to build your own PPC rules. Rocco is for sellers who want the decisions made for them, with the reason shown, and a tap to approve.",
  },
  {
    slug: "ad-badger", name: "Ad Badger", url: "https://www.adbadger.com",
    kind: "Amazon PPC software plus optional managed service, priced by ad spend tier.",
    price: "$275/mo ($2,550/yr) up to $5K ad spend; up to $1,830/mo at the top tier",
    model: "Subscription tiered by ad spend", trial: "30-day trial",
    bestFor: "Sellers who want PPC software with lots of training content",
    focus: ["Bid automation and search term harvesting", "Strong PPC education content", "Managed service option"],
    monthlyAt: (s) => (s <= 5000 ? 275 : null),
    pickThem: ["You want to learn PPC deeply with their training", "You might want a managed service later"],
    pickRocco: commonRocco,
    source: "adbadger.com/pricing (Capterra lists a different starting price)",
    angle: "Same price at $5K or $50K in ads.", sub: "Ad Badger's price climbs with your ad spend tier. Rocco is one flat price at any spend, and it handles Seller Central jobs too.",
  },
  {
    slug: "bidx", name: "BidX", url: "https://www.bidx.io",
    kind: "AI Amazon ads platform with self-service and managed plans.",
    price: "From €495/mo plus a % of ad spend (not published)",
    model: "Subscription + % of ad spend", trial: "Short trial listed",
    bestFor: "Larger EU and US brands who want AI bidding plus account managers",
    focus: ["AI bid optimization and rules", "Managed platform and managed service tiers", "Strong in European marketplaces"],
    monthlyAt: () => null,
    pickThem: ["You want a dedicated account manager on top of software", "You're a larger brand in Europe"],
    pickRocco: commonRocco,
    source: "2026 reviews checking BidX's pricing page (older listings show $295/mo)",
    angle: "Less than half the entry price. No % of spend.", sub: "BidX starts around €495 a month plus a share of ad spend. Rocco is a flat price for ads and Seller Central, any marketplace DataDoe connects, your whole team.",
  },
  {
    slug: "quartile", name: "Quartile", url: "https://quartile.com",
    kind: "Machine-learning ad management for larger brands across retail media.",
    price: "From ~$895/mo per channel (up to $10K ad spend), up to ~$9,995/mo; +$500 per extra account",
    model: "Tiered by ad spend, per channel", trial: "Demo first",
    bestFor: "Bigger brands with large budgets across Amazon, Walmart and Google",
    focus: ["Hourly machine-learning bidding", "Many channels in one platform", "Account managers"],
    monthlyAt: (s) => (s <= 10000 ? 895 : null),
    pickThem: ["You spend heavily across several channels", "You want a sales-led setup with account managers"],
    pickRocco: [...commonRocco, "You want to start today, not after a demo"],
    source: "RevenueGeeks and Findstack estimates; Quartile doesn't publish prices",
    angle: "Start in 2 minutes. No demo, no per-channel fees.", sub: "Quartile is sold through a demo, from about $895 a month per channel. Rocco is self-serve: hire, connect Amazon, set your strategy, approve your first jobs.",
  },
  {
    slug: "amazon-ppc-agency", name: "an Amazon PPC agency", url: "",
    kind: "A human team that manages your ads for a monthly retainer or a share of spend.",
    price: "Usually $1,500–$8,000/mo, or 10–20% of ad spend",
    model: "Retainer or % of ad spend", trial: "Usually a contract",
    bestFor: "Brands that want people on calls, strategy decks and creative work",
    focus: ["Strategy calls and monthly reports", "Creative, DSP and launches", "A named account manager"],
    monthlyAt: (s) => Math.max(1500, 0.12 * s),
    pickThem: ["You want people on calls and a monthly strategy deck", "You need creative, DSP or launch services", "You need multi-channel or eight-figure strategy"],
    pickRocco: ["You want the daily work done every morning, not reviewed once a month", "You want every change logged, measured and undoable", "You want a fraction of the price with no contract"],
    source: "2026 agency pricing guides and surveys (typical ranges; quotes vary a lot)",
    angle: "The daily work of an agency, for a fraction of a retainer.", sub: "Agencies usually charge $1,500–$8,000 a month or 10–20% of ad spend, and look at your account a few times a month. Rocco checks it every morning and you approve each change.",
  },
  {
    slug: "amazon-free-ad-tools", name: "Amazon's free ad tools", url: "https://advertising.amazon.com",
    kind: "The bidding, budget rules and recommendations built into the Amazon Ads console.",
    price: "Free",
    model: "Included with Amazon Ads", trial: "—",
    bestFor: "Small accounts under ~$2K a month in ads",
    focus: ["Dynamic bidding and budget rules", "Recommendations in the console", "No extra cost"],
    monthlyAt: () => 0,
    pickThem: ["Your ad spend is small and you check the console yourself", "You don't need Seller Central and ads in one place"],
    pickRocco: ["You don't have time to work through the console every day", "You want someone to decide, show the reason, and check the result on real data", "You want stock, Buy Box and listings next to ads"],
    source: "Amazon Ads console features",
    angle: "Free tools still need someone to use them.", sub: "Amazon's built-in bidding and recommendations are free, but you still have to read them, decide and click. Rocco does that every morning and asks for one tap.",
  },
  {
    slug: "amazon-ads-agent", name: "Amazon Ads Agent", url: "https://advertising.amazon.com/solutions/products/ads-agent",
    kind: "Amazon's own conversational AI inside the Amazon Ads console: describe a goal in plain words and it suggests or makes campaign changes.",
    price: "No separate price published; part of the Amazon Ads console",
    model: "Included with Amazon Ads", trial: "Closed beta for eligible advertisers (per Amazon's page)",
    bestFor: "Advertisers in the beta who only want help with campaigns, inside the console",
    focus: ["Built by Amazon, inside the Ads console", "Plain-language campaign setup and optimization", "No extra subscription"],
    monthlyAt: () => 0,
    pickThem: ["You only run campaigns and you're already in the beta", "You want Amazon's own tool and nothing outside the console"],
    pickRocco: ["You want the account checked every morning without asking, not only when you open a chat", "You want decisions made on profit, with stock, Buy Box and listings next to ads", "You run client accounts and need approvals, a change log and a weekly client report"],
    source: "Amazon Ads product page and unBoxed launch announcements (access is a closed beta; Amazon doesn't publish a price)",
    angle: "Ads Agent answers when you ask. Rocco shows up every morning.", sub: "Amazon's Ads Agent is built into the console and helps with campaigns when you ask it. Rocco checks ads, stock and listings every morning, works toward your profit, and asks you to approve each change.",
  },
  {
    slug: "datadoe-claude", name: "DataDoe + Claude", url: "https://datadoe.com",
    kind: "DataDoe connects your Amazon account to an AI; you ask Claude (or another assistant) what to do and approve its actions yourself.",
    price: "DataDoe from $97/mo (plus data rows) + a Claude plan from about $20/mo",
    model: "Two subscriptions; you run it", trial: "DataDoe has a free trial",
    bestFor: "Sellers or teams with an analyst who will open a chat and run the account every day",
    focus: ["Official Amazon access through DataDoe", "Ask anything about your account in plain words", "Full flexibility: you decide what to check"],
    monthlyAt: () => null,
    pickThem: ["You have an analyst who will run it every day", "You want to ask your own questions, not follow a routine"],
    pickRocco: ["You want the daily routine done for you: the checks, the jobs, the approvals", "You want every change capped by money rules, logged, measured on real data and undoable", "You want client reports and a team approval queue"],
    source: "DataDoe pricing page (base plan; rows and action tokens cost extra) and Claude plans, checked Nov 22-25, 2026. Rocco itself runs on DataDoe",
    angle: "Same connection. Rocco is the manager on top.", sub: "Rocco uses DataDoe to reach Amazon too. The difference is the work on top: Rocco runs the morning routine, keeps money rules, logs and measures every change, and writes the report. With DataDoe and Claude alone, someone has to do that every day.",
  },
  {
    slug: "amazon-ppc-autopilot", name: "$49 PPC autopilot tools", url: "",
    kind: "Low-cost tools that adjust bids toward a target ACoS on their own (for example m19 Autopilot, Daniks.AI Lite).",
    price: "From about $49/mo (m19 Autopilot €49/mo under €5K spend; Daniks.AI Lite $49/mo)",
    model: "Flat entry tier; higher tiers as you grow", trial: "Trials vary by tool",
    bestFor: "Small accounts that want bids handled cheaply",
    focus: ["Very low entry price", "Set a target ACoS and let it run", "Quick setup"],
    monthlyAt: (s) => (s <= 1000 ? 49 : null),
    pickThem: ["Your ad spend is under $1,000 a month", "You only need bids moved toward a target ACoS"],
    pickRocco: ["You want to see each change and the reason before it happens", "You want every change capped (±20% bid steps), logged, measured on real data and undoable", "You want stock, Buy Box and listings handled next to ads"],
    source: "m19 pricing page and 2026 PPC tool reviews (Daniks.AI tiers); check each vendor, entry tiers often cover Sponsored Products only",
    angle: "An autopilot moves bids. Rocco shows, caps and measures every change.", sub: "A $49 autopilot is a fair deal for a small account. Rocco costs more because it shows each change with the reason, keeps it inside money rules, checks the result on real data, and covers stock and listings too.",
  },
  {
    slug: "amazon-ppc-va", name: "a PPC VA or junior hire", url: "",
    kind: "A virtual assistant or junior employee who runs your ads and Seller Central tasks by hand.",
    price: "Usually $1,000–$1,700/mo for a dedicated PPC VA; US hires cost much more",
    model: "Hourly or monthly salary", trial: "Hiring and training time",
    bestFor: "Sellers who need admin, customer service and ads from one person",
    focus: ["Can do anything you train them to do", "Customer service and admin as well as ads", "A person you can talk to"],
    monthlyAt: () => 1199,
    pickThem: ["You need admin and customer service too, not only ads and stock", "You want a person on your team"],
    pickRocco: ["You want the account checked every morning, never skipped for a holiday or a sick day", "You want every change logged with the reason, measured and undoable", "You want it alongside your VA: Rocco does the daily checks, your VA does the rest"],
    source: "Wing Assistant PPC VA plans ($1,199/mo part-time, $1,699/mo full-time), VA Masters and Upwork rate guides, 2026; the yearly figure uses the part-time plan",
    angle: "Never misses a morning. Works well next to a VA.", sub: "A good PPC VA costs about $1,000–$1,700 a month and needs training and checking. Rocco runs the morning checks every day, logs every change, and leaves your VA free for the work only a person can do.",
  },
  {
    slug: "pacvue", name: "Pacvue", url: "https://pacvue.com",
    kind: "Enterprise retail media and commerce platform for large brands and agencies across many retailers.",
    price: "Not published; estimates around $500/mo minimum or ~3% of ad spend, annual contracts",
    model: "Quote-based, usually tied to ad spend", trial: "No free trial listed; demo first",
    bestFor: "Large brands and agencies with big budgets across many retailers",
    focus: ["Many retailers and retail media networks", "DSP and Amazon Marketing Cloud tools", "Enterprise reporting and support"],
    monthlyAt: (s) => Math.max(500, 0.03 * s),
    pickThem: ["You need DSP, AMC or enterprise support today", "You advertise on many retailers and need one enterprise platform"],
    pickRocco: [...commonRocco, "You want to start today, not after a demo and an annual contract"],
    source: "G2 (no published pricing) and 2026 third-party estimates; Pacvue quotes each customer",
    angle: "Dashboards need someone to run them. Rocco does the work.", sub: "Pacvue is a powerful enterprise platform, sold by quote with annual contracts. Rocco is self-serve and flat-priced: it does the daily work across ads and Seller Central and writes the report.",
  },
];

export const competitor = (slug: string) => COMPETITORS.find((c) => c.slug === slug);

/** Yearly cost at a monthly ad spend (null when the public price doesn't say). */
export function yearlyCost(c: Competitor, adSpend: number): number | null {
  const m = c.monthlyAt(adSpend);
  return m === null ? null : Math.round(m * 12);
}
