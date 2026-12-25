import { GUARANTEE_DAYS } from "./guarantee";
import { TACTICS_PLAN, LAUNCH_KIT, LISTINGS, LOGS, RESELLER } from "./tier";

/**
 * Hire Rocco pricing (Nov 24, 2026, Praveen: "just a little below Dr. PPC"): $279 a month, or $2,790 a year (2 months free),
 * annual shown first. Was $119 / $1,190 (Nov 22). Dr. PPC: $299/mo + 2% of ad spend (docs/COMPETITOR-DRPPC.md).
 * 14-day money-back guarantee on both (GUARANTEE_DAYS, lib/guarantee.ts). Flat price, no price ladder. In Dodo: two subscription products (DODO_PRODUCT_ID_ANNUAL,
 * DODO_PRODUCT_ID_MONTHLY; docs/DODO-SETUP.md). Dodo's payments API stays the source of truth for who hired Rocco.
 */
export type PlanId = "annual" | "monthly";
export const PLAN = { monthlyCents: 27900, annualCents: 279000, guaranteeDays: GUARANTEE_DAYS } as const;

export const dollars = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
/** Monthly cost of Rocco on a plan, in dollars (what the dashboard compares savings against). */
export const monthlyCost = (plan: PlanId = "annual") => (plan === "annual" ? PLAN.annualCents / 12 : PLAN.monthlyCents) / 100;

/** Copy used everywhere, so the price is said the same way on every page, text and tool. */
export const PRICE = {
  annual: dollars(PLAN.annualCents), // "$2,790"
  monthly: dollars(PLAN.monthlyCents), // "$279"
  perMonthAnnual: `$${Math.round(PLAN.annualCents / 1200)}`, // "$233"
  short: `${dollars(PLAN.annualCents)} a year (2 months free)`,
  then: `or ${dollars(PLAN.monthlyCents)} a month`,
  from: `$${Math.round(PLAN.annualCents / 1200)}/mo billed yearly`,
  guarantee: `${PLAN.guaranteeDays}-day money-back guarantee`,
  /** The answer to "$1 first month" offers: use Rocco for two weeks on your own account; not useful, all of it back. */
  tryIt: `Try me for ${PLAN.guaranteeDays} days on your own account. Not useful? Every cent back, one email, no call.`,
  line: `${dollars(PLAN.annualCents)} a year (2 months free) or ${dollars(PLAN.monthlyCents)} a month. Whole team, cancel anytime, ${PLAN.guaranteeDays}-day money-back guarantee.`,
} as const;

/** Rocco Reseller (lib/tier.ts RESELLER): $990 a year (2 months free) or $99 a month, same guarantee. */
export const RESELLER_PRICE = {
  annual: dollars(RESELLER.annualCents), // "$990"
  monthly: dollars(RESELLER.monthlyCents), // "$99"
  perMonthAnnual: `$${Math.round(RESELLER.annualCents / 1200)}`, // "$83"
  from: `${dollars(RESELLER.monthlyCents)}/mo`,
  line: `${dollars(RESELLER.annualCents)} a year (2 months free) or ${dollars(RESELLER.monthlyCents)} a month. Cancel anytime, ${GUARANTEE_DAYS}-day money-back guarantee.`,
} as const;

/** Rocco Listings (lib/tier.ts LISTINGS): $490 a year (2 months free) or $49 a month. */
export const LISTINGS_PRICE = {
  annual: dollars(LISTINGS.annualCents), // "$490"
  monthly: dollars(LISTINGS.monthlyCents), // "$49"
  perMonthAnnual: `$${Math.round(LISTINGS.annualCents / 1200)}`, // "$41"
  line: `${dollars(LISTINGS.annualCents)} a year (2 months free) or ${dollars(LISTINGS.monthlyCents)} a month. Cancel anytime, ${GUARANTEE_DAYS}-day money-back guarantee.`,
} as const;
/** Rocco Logs (lib/tier.ts LOGS): per Amazon account, $390 a year or $39 a month each, minimum 5 accounts. */
export const LOGS_PRICE = {
  annual: dollars(LOGS.annualCents), // "$390"
  monthly: dollars(LOGS.monthlyCents), // "$39"
  perMonthAnnual: `$${Math.round(LOGS.annualCents / 1200)}`, // "$33"
  line: `${dollars(LOGS.annualCents)} a year or ${dollars(LOGS.monthlyCents)} a month per Amazon account, minimum ${LOGS.minSeats}. Cancel anytime, ${GUARANTEE_DAYS}-day money-back guarantee.`,
} as const;
/** The tactics library (lib/tier.ts TACTICS_PLAN): $290 a year (2 months free) or $29 a month. */
export const TACTICS_PRICE = {
  annual: dollars(TACTICS_PLAN.annualCents), // "$290"
  monthly: dollars(TACTICS_PLAN.monthlyCents), // "$29"
  line: `${dollars(TACTICS_PLAN.annualCents)} a year (2 months free) or ${dollars(TACTICS_PLAN.monthlyCents)} a month. Cancel anytime, ${GUARANTEE_DAYS}-day money-back guarantee.`,
} as const;
/** Launch kit, one time (lib/tier.ts LAUNCH_KIT). */
export const KIT_PRICE = dollars(LAUNCH_KIT.cents); // "$49"

export interface PriceState {
  sold: number; // teams that have hired Rocco (unique paying customers)
  priceCents: number; // annual plan
  renewCents: number; // monthly plan
  live: boolean; // true if the count came from Dodo
}

export function stateFor(sold: number, live: boolean): PriceState {
  return { sold, priceCents: PLAN.annualCents, renewCents: PLAN.monthlyCents, live };
}
