/**
 * Home page "Who's reading?" (Dec 8): one panel per buyer type from docs/OBJECTIONS.md Part 1, each with the
 * objections that buyer raises first and a plain answer. Rule from the doc: say only what is true today.
 * Every `link` must be a live answer page or an existing page (lib/home-personas.test.ts checks answers are live),
 * so a draft answer (who built Rocco, compliance, vendor test, client report emails) is never linked from here.
 */
import { AGENCY } from "./tier";
import { PRICE, RESELLER_PRICE } from "./pricing";
import { GUARANTEE_DAYS } from "./guarantee";

export type PersonaId = "brand" | "agency" | "reseller" | "vendor";

export interface Objection { q: string; a: string; link?: { href: string; label: string } }

export interface Persona {
  id: PersonaId;
  tab: string;          // the tab label
  short: string;        // hero chip
  emoji: string;
  hello: string;        // speaks to their day, in their words
  pain: string[];       // what their mornings look like today
  objections: Objection[];
  plan: { name: string; price: string; note: string; href: string; intent: { plan: string; seats?: number; tier?: "reseller" } };
  notFor: string;       // honest "pick something else if"
}

const per = (c: number) => `$${c / 100}`;
const agencyFrom = per(AGENCY.bands[AGENCY.bands.length - 1].perMonthYearlyCents);
const agencyTo = per(AGENCY.bands[0].perMonthYearlyCents);

export const PERSONAS: Persona[] = [
  {
    id: "brand", short: "a brand owner", tab: "I own a brand", emoji: "🏷️",
    hello: "You do PPC at 11 PM after everything else, and you're never sure it's actually making money.",
    pain: ["ACoS looks fine while TACoS creeps up", "Ads keep spending on a product that's about to stock out", "A competitor bids on your brand name and you find out weeks later"],
    objections: [
      { q: "Show me it works on an account like mine.", a: "Fair. The best proof is your own account: connect free and see every job Rocco finds, with its dollar value, your profit per product and the plan. You pay only when you approve the first change, and you have 14 days to ask for every cent back.", link: { href: "/answers/rocco-free-trial", label: "How the free first look works" } },
      { q: "I tried an autopilot. It burned money.", a: "Rocco shows each change with the reason before it happens. Bid moves are capped at ±20%, nothing goes below break-even, and every change is measured on real data before Rocco calls it.", link: { href: "/answers/amazon-ppc-autopilot-wasted-money", label: "Why autopilots waste money" } },
      { q: "Amazon's Ads Agent is free. Why pay?", a: "Ads Agent works on campaigns when you ask it. Rocco checks ads, stock and listings every morning unasked and decides on your profit, not your spend.", link: { href: "/compare/amazon-ads-agent", label: "Rocco vs Amazon Ads Agent" } },
      { q: "I don't have time to approve things every morning.", a: "Approve in one tap from iMessage, WhatsApp or Slack, or reply 1 to approve the morning batch. Or set rules so small, safe fixes go through inside your limits.", link: { href: "/answers/approval-fatigue", label: "Approving without the busywork" } },
    ],
    plan: { name: "Hire Rocco", price: `${PRICE.annual}/yr or ${PRICE.monthly}/mo`, note: "Flat at any ad spend. Whole team.", href: "/pricing", intent: { plan: "annual" } },
    notFor: "Selling on Walmart or TikTok Shop too, or need DSP? Rocco is Amazon-only and doesn't do DSP yet.",
  },
  {
    id: "agency", short: "an agency", tab: "I run an agency", emoji: "🏢",
    hello: "Your account managers spend the morning on the same checks across 30 accounts, and Mondays disappear into client reports.",
    pain: ["A budget runs dry on a big day and nobody notices", "A good manager leaves and takes the account knowledge with them", "Clients ask \"what did you actually do this week?\""],
    objections: [
      { q: "If clients see Rocco, they'll ask why they pay us.", a: "They don't see Rocco. Reports and the client page carry your agency's name and logo.", link: { href: "/answers/white-label-amazon-ppc-ai", label: "White-label, how it works" } },
      { q: "I need to switch it off instantly, per client.", a: "One switch stops all changes on one client, or on every client at once, and it's logged. Juniors can propose; only the roles you choose can approve.", link: { href: "/answers/rocco-kill-switch", label: "The per-client kill switch" } },
      { q: "Our strategy is our edge.", a: "Each client gets its own strategy: goal, target ACoS, budget limits and what never to touch. Rocco follows it and shows the reason for every job.", link: { href: "/answers/custom-ppc-strategy-per-client", label: "Strategy per client" } },
      { q: "Will client data leak or train someone else's tool?", a: "No model is trained on Amazon data, and each client's data is kept separate from every other client's.", link: { href: "/data-policy", label: "Data policy" } },
    ],
    plan: { name: "Rocco Agency", price: `${agencyFrom}–${agencyTo} per account / mo`, note: `Billed yearly, from ${AGENCY.minSeats} accounts. Cheaper per account as you grow.`, href: "/agency", intent: { plan: "agency_annual", seats: AGENCY.minSeats } },
    notFor: "Need DSP, Amazon Marketing Cloud or Walmart today? Rocco doesn't cover those yet.",
  },
  {
    id: "reseller", short: "a reseller", tab: "I resell (OA, RA, wholesale)", emoji: "📦",
    hello: "You don't need a PPC robot. You need to know why you lost the Buy Box and which stock to dump before storage fees hit.",
    pain: ["Buy Box share drops overnight and you don't know why", "Aged stock eats the margin on everything else", "One bad reprice turns every sale into a loss"],
    objections: [
      { q: "I don't run ads.", a: "Then Rocco won't push you to. Reseller mode leads with the Buy Box, aged stock and account health. Ads only come up on listings where you hold most of the Buy Box.", link: { href: "/answers/rocco-for-amazon-resellers", label: "Rocco for resellers" } },
      { q: "Don't touch my prices without a floor.", a: "Rocco won't reprice on its own without a floor you set, and it never goes past your min and max. Already running a repricer on an account? Rocco leaves prices there alone.", link: { href: "/answers/rocco-and-repricers", label: "Rocco and your repricer" } },
      { q: "$279 is more than I make on 100 units.", a: `That's why Rocco Reseller is ${RESELLER_PRICE.from}, priced for thin margins.`, link: { href: "/answers/rocco-reseller-pricing", label: "Reseller pricing" } },
    ],
    plan: { name: "Rocco Reseller", price: `${RESELLER_PRICE.from}`, note: "Buy Box, aged stock, price match with your floor.", href: "/reseller", intent: { plan: "reseller_annual", tier: "reseller" } },
    notFor: "Small retail arbitrage with a handful of SKUs? The free tools may be all you need.",
  },
  {
    id: "vendor", short: "a vendor", tab: "I'm a vendor (1P)", emoji: "🏭",
    hello: "Your week is purchase orders, shortages and deductions you only half understand.",
    pain: ["Chargebacks show up with no clear reason", "Fill rate slips and nobody flags it", "Retail readiness gaps quietly cost you sales"],
    objections: [
      { q: "Do you support Vendor Central?", a: "Vendor mode reads purchase orders, fill rate, shortages, deductions and retail readiness, and suggests which deductions to dispute. It's early access: we haven't run it on a live vendor account yet, so we'll tell you exactly what works on yours." },
      { q: "Will it file disputes for me?", a: "No. Rocco suggests the dispute and why. You file it. The data we get doesn't include the reason codes needed to file safely." },
    ],
    plan: { name: "Hire Rocco", price: `${PRICE.annual}/yr or ${PRICE.monthly}/mo`, note: "Vendor mode included. Early access.", href: "/pricing", intent: { plan: "annual" } },
    notFor: "Need a vendor tool with a long track record today? Wait for our first live vendor results.",
  },
];

/** The objections everyone shares (docs/OBJECTIONS.md Part 1), answered honestly. Strategy first (a real buyer's question after the video, Dec 13). */
export const EVERYONE: { k: string; icon: string; q: string; a: string; link: { href: string; label: string } }[] = [
  { k: "Strategy", icon: "🧭", q: "Is it only automations, or real strategy, like ranking?", a: "Strategy first. You set the goal per account (profit, balance or growth, which buys rank) and a launch phase. Rocco picks every job to fit it: no cuts while a launch ranks, new searches to rank for found every week from Amazon's own data, winning searches moved into their own campaigns and written into your listing, and your brand defended.", link: { href: "/answers/does-rocco-do-ranking-strategy", label: "How Rocco handles ranking" } },
  { k: "Trust", icon: "🛡️", q: "Will this get my account in trouble?", a: "Rocco never logs in to Seller Central or scrapes it. Every change goes through official Amazon APIs via DataDoe, an Amazon-approved developer, only after you approve it, and one switch stops Rocco on an account within a minute.", link: { href: "/answers/can-ai-tools-get-amazon-account-suspended", label: "Can AI tools get you suspended?" } },
  { k: "Control", icon: "✋", q: "Will it change things I didn't approve?", a: "Not by default. Every change waits for your tap, is logged with who approved it, and can be undone.", link: { href: "/answers/undo-rocco-changes", label: "Undoing a change" } },
  { k: "Proof", icon: "🔍", q: "Where are the case studies?", a: `Rocco is new, so we won't show made-up ones. The proof is your own account: connect free, see every job Rocco finds with its dollar value, and pay only when you approve the first change. Then ${GUARANTEE_DAYS} days to ask for every cent back.`, link: { href: "/answers/rocco-results", label: "What results to expect" } },
  { k: "Price", icon: "⚖️", q: "Isn't a VA, agency or $49 tool cheaper?", a: "Sometimes, and each comparison says when to pick them instead. Rocco is flat, never a % of your ad spend.", link: { href: "/compare", label: "Every comparison, honestly" } },
  { k: "Free AI", icon: "💬", q: "Can't ChatGPT or Claude do this?", a: "Yes, Claude and ChatGPT can read your reports, and with Amazon's connectors they can make changes too. What they don't do on their own is check the account every morning, keep bids inside your limits, remember what was changed and why, or check on real data whether it worked. You can add Rocco to Claude or ChatGPT and get both.", link: { href: "/compare/claude", label: "Rocco vs Claude" } },
  { k: "Tomorrow", icon: "🔌", q: "What if Rocco shuts down?", a: "Every change is a normal Amazon setting, so your account keeps working. Export your full change log as CSV or PDF any time.", link: { href: "/answers/what-if-rocco-shuts-down", label: "If Rocco shuts down" } },
];
