import type { Workspace } from "./store/types";

/**
 * Three products (Dec 3, 2026, Praveen):
 *  - "full": Hire Rocco, $2,790/yr or $279/mo. Everything.
 *  - "reseller": Rocco Reseller, $990/yr or $99/mo, for arbitrage and wholesale sellers. Stock, Buy Box, aged stock,
 *    restock, profit per SKU, sourcing check, daily text. No ad jobs, no listing copy, A+ or images (resellers don't
 *    own the brand).
 *  - "agency": Rocco Agency, per Amazon account per month, billed yearly; minimum 10 accounts (AGENCY below).
 *    Everything in Hire Rocco on every account (Reseller jobs too), one login across all client accounts, teammates
 *    with named approvals, a weekly client report per account. ws.seats = Amazon accounts paid for.
 * Shared contract: billing sets ws.tier (and ws.seats for agency) from the Dodo product paid for; features gate on these helpers.
 */
export type Tier = "full" | "reseller" | "agency" | "listings" | "logs";
export const RESELLER = { monthlyCents: 9900, annualCents: 99000, name: "Rocco Reseller" } as const;

/**
 * Dec 21, 2026 (Praveen: "go ahead if we have 80%+ margin"; maths in docs/PRICING-MODEL.md "Listings, Logs, Launch kit"):
 *  - "listings": Rocco Listings, $49/mo or $490/yr. Listing calendar, AI shopping check, listing copy rewrite + Undo,
 *    keyword watch, change log, and one full-listing makeover (images 2-7 + A+) per month on the plan, extras $19
 *    (~$5.06 AI each: ~73% margin, accepted by Praveen Dec 21; lib/makeover.ts).
 *    3 listings on the calendar; each extra listing $2/month (LISTINGS.extraListingCents, its own Dodo subscription,
 *    ~$0.50 of AI and DataDoe each: kept close to cost on purpose, the margin is in the base price).
 *    No ad jobs, no stock jobs.
 *  - "logs": Rocco Logs, per Amazon account, $39/mo or $390/yr each, minimum 5 accounts. The change log only.
 *  - Launch kit: $49 one time (LAUNCH_KIT), no tier: one product's copy + listing images + A+ for a product not on
 *    Amazon yet, on any team with a connected account (it adds one makeover credit; lib/billing.ts).
 */
export const LISTINGS = { monthlyCents: 4900, annualCents: 49000, name: "Rocco Listings", listings: 3, extraListingCents: 200 } as const;
export const LOGS = { monthlyCents: 3900, annualCents: 39000, minSeats: 5, name: "Rocco Logs" } as const;
/** The Amazon tactics library (Dec 24, 2026, docs/TACTICS.md): an add-on any team can hold, not a tier. It opens tactics, never Rocco. */
export const TACTICS_PLAN = { monthlyCents: 2900, annualCents: 29000, name: "Rocco Tactics" } as const;
export const LAUNCH_KIT = { cents: 4900, name: "Launch kit" } as const;
/** Whole number of Logs accounts, at least the minimum. */
export const cleanLogSeats = (n: unknown): number => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v >= LOGS.minSeats ? Math.min(v, 10_000) : LOGS.minSeats;
};

/**
 * Rocco Agency price bands (Praveen, Dec 3). Price is per Amazon account; the band is set by how many accounts.
 * Monthly = yearly-per-month × 1.2, rounded to whole dollars. One Dodo product per band and billing period
 * (DODO_PRODUCT_ID_AGENCY_{10,25,50}_{ANNUAL,MONTHLY}); the checkout quantity = accounts.
 */
export type AgencyBand = 10 | 25 | 50;
export const AGENCY = {
  name: "Rocco Agency",
  minSeats: 10,
  maxSeats: 200, // the /agency selector's top; more by email
  bands: [
    { min: 10, perMonthYearlyCents: 14900, annualCents: 178800, monthlyCents: 17900 },
    { min: 25, perMonthYearlyCents: 11900, annualCents: 142800, monthlyCents: 14300 },
    { min: 50, perMonthYearlyCents: 9900, annualCents: 118800, monthlyCents: 11900 },
  ] as const,
} as const;
export type AgencyBilling = "annual" | "monthly";

/** Whole number of accounts, at least the minimum. */
export const cleanSeats = (n: unknown): number => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v >= AGENCY.minSeats ? Math.min(v, 10_000) : AGENCY.minSeats;
};
/** The price band for a number of accounts (10+, 25+ or 50+). */
export function agencyBand(seats: number) {
  const s = cleanSeats(seats);
  return [...AGENCY.bands].reverse().find((b) => s >= b.min)!;
}
/** Per-account and total price for `seats` accounts, in cents. */
export function agencyPrice(seats: number, billing: AgencyBilling = "annual") {
  const s = cleanSeats(seats);
  const b = agencyBand(s);
  const perAccount = billing === "annual" ? b.annualCents : b.monthlyCents; // per period
  const perAccountMonth = billing === "annual" ? b.perMonthYearlyCents : b.monthlyCents;
  return { seats: s, band: b.min as AgencyBand, perAccount, perAccountMonth, total: perAccount * s, totalPerMonth: perAccountMonth * s };
}

/**
 * The price ladder has cliffs: 20–24 accounts cost more in total than 25, and 42–49 more than 50. The prices stay
 * as Praveen set them (changing them needs his OK); the seat picker on /agency offers the cheaper, larger count
 * instead, so nobody pays more for fewer accounts. Null when `seats` is already the cheapest way to get them.
 */
export function cheaperAt(seats: number, billing: AgencyBilling = "annual"): { seats: number; total: number } | null {
  const now = agencyPrice(seats, billing);
  let best: { seats: number; total: number } | null = null;
  for (const b of AGENCY.bands) {
    if (b.min <= now.seats) continue;
    const p = agencyPrice(b.min, billing);
    if (p.total <= now.total && (!best || p.total < best.total)) best = { seats: b.min, total: p.total };
  }
  return best;
}

type TierInput = Pick<Workspace, "tier"> & { audit?: { tier?: "reseller" | "listings" | "logs" } };
/**
 * The team's product. A paying team: what billing set (ws.tier). A free audit started from /reseller
 * (ws.audit.tier, Dec 3 item 20) reads as "reseller": reseller jobs, no ad jobs, Reseller prices on the hire sheet.
 */
export const tierOf = (ws: TierInput): Tier => ws.tier ?? ws.audit?.tier ?? "full";

/** Features a reseller team does not get (they open the upgrade sheet instead). */
export const FULL_ONLY = ["ads", "listings_copy", "aplus", "images", "tidy", "actions_studio", "autopilot_ads"] as const;
export type Feature = (typeof FULL_ONLY)[number] | "restock" | "buybox" | "aged" | "sourcing" | "invoices" | "profit" | "first_look" | "daily_text" | "logs";

/** What the two narrow plans get (everything else opens the upgrade sheet). */
const ONLY: Partial<Record<Tier, readonly Feature[]>> = {
  listings: ["listings_copy", "aplus", "images", "profit", "first_look", "logs"],
  logs: ["first_look", "logs"],
};

/** Hire Rocco and Rocco Agency get everything; Rocco Reseller everything but FULL_ONLY; Listings and Logs only their list. */
export function can(ws: TierInput, f: Feature): boolean {
  const t = tierOf(ws);
  const only = ONLY[t];
  if (only) return only.includes(f);
  return t === "full" || t === "agency" || !(FULL_ONLY as readonly string[]).includes(f);
}
