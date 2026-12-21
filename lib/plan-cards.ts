import { INCLUDED_ACCOUNTS } from "./accounts";
import { GUARANTEE_DAYS } from "./guarantee";
import { dollars, PLAN, PRICE, RESELLER_PRICE } from "./pricing";
import { AGENCY, agencyPrice, RESELLER } from "./tier";

/**
 * The /pricing plan chooser (Dec 3, 2026, Praveen: "one chooser for all three plans"). Card data is built here from
 * the price constants (lib/pricing.ts, lib/tier.ts), so a card never shows a price the checkout doesn't charge.
 * The comparison table under it is lib/plan-compare.ts (server only). Layout only: prices, plans, checkout unchanged.
 */
export type Period = "annual" | "monthly";
export type PlanKey = "reseller" | "full" | "agency";
/** Order on the page: smallest plan, Hire Rocco (the main one) in the middle, Agency last. */
export const PLAN_ORDER: PlanKey[] = ["reseller", "full", "agency"];

export interface PlanCard {
  key: PlanKey;
  name: string;
  who: string;
  badge?: string;
  price: string; // the big number, per month
  per: string; // "/month" or "/account/month"
  bill: string; // the line under the price
  features: string[];
}

/** Local (PPP) Hire Rocco prices, already formatted, when the visitor's country has one (lib/ppp.ts). */
export interface HireLocal { annual: string; monthly: string; perMonthAnnual: string }

/** Agency yearly saving vs monthly, as a whole percent (same for every band within rounding: ~17%). */
export const agencySavePct = () => Math.round((1 - AGENCY.bands[0].perMonthYearlyCents / AGENCY.bands[0].monthlyCents) * 100);

export function planCards(period: Period, o: { seats?: number; hireLocal?: HireLocal | null } = {}): PlanCard[] {
  const yr = period === "annual";
  const h = o.hireLocal ?? { annual: PRICE.annual, monthly: PRICE.monthly, perMonthAnnual: PRICE.perMonthAnnual };
  const a = agencyPrice(o.seats ?? AGENCY.minSeats, period);
  const top = AGENCY.bands[AGENCY.bands.length - 1];
  const from = dollars(yr ? top.perMonthYearlyCents : top.monthlyCents);
  const cards: Record<PlanKey, PlanCard> = {
    reseller: {
      key: "reseller",
      name: RESELLER.name,
      who: "For arbitrage and wholesale sellers who don't run ads.",
      price: yr ? RESELLER_PRICE.perMonthAnnual : RESELLER_PRICE.monthly,
      per: "/month",
      bill: yr ? `${RESELLER_PRICE.annual} billed yearly · 2 months free` : "billed monthly · cancel anytime",
      features: [
        "Buy Box lost: one-tap price match inside your min and max",
        "Aged stock before storage fees: price drop or removal",
        "One-tap restock, out of stock and stranded alerts",
        "Profit per SKU and a sourcing ROI check",
        "Seller Central only, no Ads account needed",
      ],
    },
    full: {
      key: "full",
      name: "Hire Rocco",
      who: "For brands and vendors, any size.",
      badge: "For brands & vendors",
      price: yr ? h.perMonthAnnual : h.monthly,
      per: "/month",
      bill: yr ? `${h.annual} billed yearly · 2 months free` : "billed monthly · cancel anytime",
      features: [
        "Ad jobs: bids, negatives, budgets, new exact campaigns",
        "Listing copy, A+ and images, with your approval",
        "Sponsored Brands ads built for you",
        "Autopilot for ad jobs, only if you switch it on",
        `${INCLUDED_ACCOUNTS} Amazon accounts and your whole team`,
        "Includes everything in Rocco Reseller",
      ],
    },
    agency: {
      key: "agency",
      name: AGENCY.name,
      who: `For agencies and freelancers with ${AGENCY.minSeats}+ client accounts.`,
      price: dollars(a.perAccountMonth),
      per: "/account/month",
      bill: yr
        ? `${a.seats} accounts · ${dollars(a.total)} billed yearly · save ~${agencySavePct()}%`
        : `${a.seats} accounts · ${dollars(a.total)}/month · cancel anytime`,
      features: [
        `From ${from}/account at ${top.min}+ accounts`,
        "Everything in Hire Rocco on every client account",
        "One agency login, every approval named",
        "A client report per account with your agency's name",
        `Minimum ${AGENCY.minSeats} accounts, add more any time`,
      ],
    },
  };
  return PLAN_ORDER.map((k) => cards[k]);
}

/** One line under the cards, true for all three plans. */
export const ALL_PLANS_LINE = `All plans: ${GUARANTEE_DAYS}-day money-back guarantee · cancel anytime · you approve every change by default`;

/** Plan names for table headers and mobile cell captions. */
export const PLAN_NAME: Record<PlanKey, string> = { reseller: RESELLER.name, full: "Hire Rocco", agency: AGENCY.name };

/** Hire Rocco list price, for the local-price note. */
export const HIRE_LIST = `${dollars(PLAN.annualCents)}/yr or ${dollars(PLAN.monthlyCents)}/mo`;
