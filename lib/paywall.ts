import { PRICE, RESELLER_PRICE } from "./pricing";
import { hasAccess } from "./access";
import { checkoutUrl, isAgencyPlan, isListingsPlan, isLogsPlan, isResellerPlan, type CheckoutPlan } from "./payments";
import { AGENCY, cleanLogSeats, cleanSeats, LISTINGS, LOGS, tierOf } from "./tier";
import { dollars, type PlanId, type PriceState } from "./pricing";
import { SITE } from "./site";
import type { Workspace } from "./store/types";
import type { buildBrief } from "./workspace";

/**
 * When Rocco asks for money. Never on the demo, setup, the first numbers or the free top-3 fixes.
 * Only at moments of proven value, each throttled so it never nags:
 *  - found:  he just found money and part of it is locked (every 3 days at most)
 *  - worked: a change he proposed was measured as working (once per win)
 *  - locked: they tried to approve a locked fix (always: they already want it)
 *  - team:   a second teammate joined (once)
 * Mutates ws.nudges; the caller saves the workspace.
 */
export type Moment = "found" | "worked" | "locked" | "team";
type Brief = Awaited<ReturnType<typeof buildBrief>>;
const DAY = 86_400_000;
const GAP: Record<Moment, number> = { found: 3 * DAY, worked: Infinity, locked: 0, team: Infinity };
const $ = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/** Checkout tagged with the workspace, so the payment unlocks it automatically (see /api/dodo/webhook). */
/** Checkout for one more Amazon account on this team (null when the product isn't set up). */
export const extraAccountUrl = (ws: Workspace) => checkoutUrl({ ref: ws.id, email: ws.ownerEmail ?? ws.checkoutEmail, redirect: `${SITE.url}/welcome`, plan: "extra" });
/**
 * Checkout for this team. Default plan: yearly of the product the team is on (a Rocco Reseller team rehires Rocco
 * Reseller); pass "annual"/"monthly" for Hire Rocco (also the upgrade), "reseller_annual"/"reseller_monthly" for Reseller.
 * Product not set in Dodo yet: /pricing (Hire Rocco) or /reseller, which says "coming soon" (never a broken link).
 */
export const hireUrl = (ws: Workspace, plan?: CheckoutPlan, seats?: number) => {
  // Rocco Agency teams rehire Rocco Agency, same billing period and seats (lib/tier.ts).
  const t = tierOf(ws);
  // A free audit started from a plan button (connect first, pay at the first approval): that plan and seats.
  plan ??= ws.audit?.plan; seats ??= ws.audit?.seats;
  const m = ws.plan === "monthly";
  const p: CheckoutPlan = plan ?? (t === "reseller" ? "reseller_annual" : t === "agency" ? (m ? "agency_monthly" : "agency_annual") : t === "listings" ? (m ? "listings_monthly" : "listings_annual") : t === "logs" ? (m ? "logs_monthly" : "logs_annual") : "annual");
  const quantity = isAgencyPlan(p) ? cleanSeats(seats ?? ws.seats) : isLogsPlan(p) ? cleanLogSeats(seats ?? ws.seats) : undefined;
  return checkoutUrl({ ref: ws.id, partner: ws.partner, email: ws.ownerEmail ?? ws.checkoutEmail, redirect: `${SITE.url}/welcome`, plan: p, quantity }) ?? `${SITE.url}/${isResellerPlan(p) ? "reseller?soon=1" : isAgencyPlan(p) ? "agency?soon=1" : isListingsPlan(p) ? "listings?soon=1" : isLogsPlan(p) ? "logs?soon=1" : "pricing"}`;
};
/**
 * Rocco Agency: checkout for `add` more Amazon accounts on this team (a second agency subscription, same billing
 * period, priced at the band of the new total). Null when the products aren't set.
 */
export const agencyAddUrl = (ws: Workspace, add = 5) => {
  const n = Math.max(1, Math.floor(add));
  const total = (ws.seats ?? AGENCY.minSeats) + n;
  return checkoutUrl({ ref: ws.id, email: ws.ownerEmail ?? ws.checkoutEmail, redirect: `${SITE.url}/welcome`, plan: ws.plan === "monthly" ? "agency_monthly" : "agency_annual", quantity: n, addon: { total } });
};
/** Upgrade a Rocco Reseller team to Hire Rocco (yearly). */
export const upgradeUrl = (ws: Workspace) => hireUrl(ws, "annual");

export function paywall(
  ws: Workspace,
  b: Brief,
  moment: Moment,
  o: { now?: Date; price?: PriceState | null; key?: string; saved?: number } = {},
): { text: string; url: string } | null {
  if (hasAccess(ws, o.now)) return null;
  const now = o.now ?? new Date();
  const hidden = b.perBrand.reduce((t, x) => t + x.hidden, 0);
  const hiddenValue = b.perBrand.reduce((t, x) => t + (x.hiddenValue ?? 0), 0);
  const freeValue = b.perBrand.reduce((t, x) => t + x.openValue, 0);
  if (moment !== "locked" && !hidden) return null;
  const tag = o.key ? `${moment}:${o.key}` : moment;
  const last = ws.nudges?.[tag];
  if (last && now.getTime() - new Date(last).getTime() < GAP[moment]) return null;
  ws.nudges = { ...(ws.nudges ?? {}), [tag]: now.toISOString() };

  const total = `~${$(freeValue + hiddenValue)}/mo across ${hidden} fix${hidden === 1 ? "" : "es"}`;
  const offer = tierOf(ws) === "listings" ? `Keep ${LISTINGS.name}: ${dollars(LISTINGS.annualCents)} a year or ${dollars(LISTINGS.monthlyCents)} a month. ${PRICE.guarantee}.` : tierOf(ws) === "logs" ? `Keep ${LOGS.name}: ${dollars(LOGS.monthlyCents)} per account a month. ${PRICE.guarantee}.` : tierOf(ws) === "reseller" ? `Keep Rocco Reseller: ${RESELLER_PRICE.line}` : tierOf(ws) === "agency" ? `Keep ${AGENCY.name} on: ${PRICE.guarantee}.` : `Hire me: ${PRICE.short}, ${PRICE.then}. ${PRICE.guarantee}.`;
  const text = {
    found: `💰 I found ${total} in your account. ${offer}`,
    worked: `✅ That fix worked${o.saved ? ` (~${$(o.saved)} so far)` : ""}. Keep me on: ${offer}`,
    locked: `🔒 Approving fixes needs an active Rocco. ${offer}`,
    team: `Your team's on Rocco now 🦝 One plan covers everyone. ${offer}`,
  }[moment];
  return { text, url: hireUrl(ws) };
}
