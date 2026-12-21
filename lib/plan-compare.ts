import { EXTRA_ACCOUNT_CENTS, INCLUDED_ACCOUNTS } from "./accounts";
import { GUARANTEE_DAYS } from "./guarantee";
import type { PlanKey } from "./plan-cards";
import { dollars, PRICE, RESELLER_PRICE } from "./pricing";
import { videoAdsOn } from "./brand-ads-copy";
import { SB } from "./sb-ads";
import { MAX_MEMBERS } from "./team";
import { AGENCY, can, type Feature, type Tier } from "./tier";

/**
 * The /pricing comparison table (Dec 3, 2026). Every cell comes from the code: feature rows read lib/tier.ts can()
 * (so they follow the same gate as the dashboard and the API's 402s), accounts from lib/accounts.ts, teammates from
 * lib/team.ts, prices from lib/pricing.ts and AGENCY. Server only (lib/team.ts reads the session).
 */
const extra = dollars(EXTRA_ACCOUNT_CENTS);
/** Comparison table: a row per feature, a cell per plan. Feature rows read lib/tier.ts can(), so they follow the gate. */
export interface CompareRow { label: string; cells: Record<PlanKey, string> }
const TIER: Record<PlanKey, Tier> = { reseller: "reseller", full: "full", agency: "agency" };
const per = (f: (t: Tier) => string): Record<PlanKey, string> => ({ reseller: f(TIER.reseller), full: f(TIER.full), agency: f(TIER.agency) });
const tick = (f: Feature) => per((t) => (can({ tier: t }, f) ? "✓" : "—"));
const b0 = AGENCY.bands[0];
const bN = AGENCY.bands[AGENCY.bands.length - 1];

export const COMPARE_ROWS: CompareRow[] = [
  { label: "Price", cells: {
    reseller: `${RESELLER_PRICE.annual}/yr or ${RESELLER_PRICE.monthly}/mo`,
    full: `${PRICE.annual}/yr or ${PRICE.monthly}/mo`,
    agency: `${dollars(bN.perMonthYearlyCents)}–${dollars(b0.perMonthYearlyCents)} per account/mo yearly, ${dollars(bN.monthlyCents)}–${dollars(b0.monthlyCents)} monthly`,
  } },
  { label: "Ad jobs: bids, negatives, budgets", cells: tick("ads") },
  { label: "New exact campaigns from searches that sell", cells: tick("ads") },
  { label: "Placements (top of search vs product pages), budget pacing, day-of-week budget schedules", cells: tick("ads") },
  { label: "Branded vs non-branded ACoS", cells: tick("ads") },
  { label: videoAdsOn() ? `Sponsored Brands ads: product image ads and 15-second video ads from your product photo (${SB.videosPerMonth} videos a month per account, extras $${SB.extraVideoCents / 100})` : "Sponsored Brands product image ads, built for you", cells: tick("ads") },
  { label: "Listing copy, A+ and listing images", cells: tick("listings_copy") },
  { label: "Tidy campaigns and the Actions studio", cells: tick("tidy") },
  { label: "Buy Box lost: price match inside your min and max", cells: tick("buybox") },
  { label: "Aged stock: price drop or removal order", cells: tick("aged") },
  { label: "One-tap restock", cells: tick("restock") },
  { label: "Sourcing ROI check", cells: tick("sourcing") },
  { label: "Profit per SKU", cells: tick("profit") },
  { label: "Amazon accounts", cells: {
    reseller: `${INCLUDED_ACCOUNTS} included, +${extra}/mo each extra`,
    full: `${INCLUDED_ACCOUNTS} included, +${extra}/mo each extra`,
    agency: `One per account you pay for (min ${AGENCY.minSeats})`,
  } },
  { label: "Autopilot", cells: per((t) => (can({ tier: t }, "autopilot_ads") ? "Approve every move, Inside guardrails or Fully autonomous (ad jobs)" : "You approve every change")) },
  { label: "Teammates", cells: per(() => `Up to ${MAX_MEMBERS}, every approval named`) },
  { label: "Account report", cells: { reseller: "✓", full: "✓", agency: "✓ with your agency's name" } },
  { label: "Money-back guarantee", cells: per(() => `${GUARANTEE_DAYS} days`) },
];

