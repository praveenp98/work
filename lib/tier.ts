import type { Workspace } from "./store/types";

/**
 * Two products (Dec 3, 2026, Praveen):
 *  - "full": Hire Rocco, $2,790/yr or $279/mo. Everything.
 *  - "reseller": Rocco Reseller, $990/yr or $99/mo, for arbitrage and wholesale sellers. Stock, Buy Box, aged stock,
 *    restock, profit per SKU, sourcing check, daily text. No ad jobs, no listing copy, A+ or images (resellers don't
 *    own the brand).
 * Shared contract: billing sets ws.tier from the Dodo product paid for; features gate on these helpers.
 */
export type Tier = "full" | "reseller";
export const RESELLER = { monthlyCents: 9900, annualCents: 99000, name: "Rocco Reseller" } as const;

/**
 * The team's product. A paying team: what billing set (ws.tier). A free audit started from /reseller
 * (ws.audit.tier, Dec 3 item 20) reads as "reseller": reseller jobs, no ad jobs, Reseller prices on the hire sheet.
 */
export const tierOf = (ws: Pick<Workspace, "tier"> & { audit?: { tier?: "reseller" } }): Tier => ws.tier ?? ws.audit?.tier ?? "full";

/** Features a reseller team does not get (they open the upgrade sheet instead). */
export const FULL_ONLY = ["ads", "listings_copy", "aplus", "images", "tidy", "actions_studio", "autopilot_ads"] as const;
export type Feature = (typeof FULL_ONLY)[number] | "restock" | "buybox" | "aged" | "sourcing" | "profit" | "first_look" | "daily_text";

export function can(ws: Pick<Workspace, "tier"> & { audit?: { tier?: "reseller" } }, f: Feature): boolean {
  return tierOf(ws) === "full" || !(FULL_ONLY as readonly string[]).includes(f);
}
