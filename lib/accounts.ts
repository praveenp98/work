import type { Workspace } from "./store/types";
import { AGENCY, tierOf, LOGS } from "./tier";

/**
 * Amazon accounts per plan (Nov 22, Praveen): 3 included (each marketplace counts as one account), each extra +$49/mo
 * (Dodo product DODO_PRODUCT_ID_EXTRA_ACCOUNT, one subscription per extra account).
 *
 * Remove / swap: removing an account frees its slot right away only if it was connected less than 24 hours ago
 * (connected the wrong one). Otherwise the slot frees 30 days after removal, so one plan can't rotate through
 * unlimited client accounts. Existing teams already over the limit keep what they have; they just can't add more.
 */
export const INCLUDED_ACCOUNTS = 3;
export const EXTRA_ACCOUNT_CENTS = 4900;
export const SWAP_COOLDOWN_DAYS = 30;
const DAY = 86_400_000;

export interface ExtraSlot { subscriptionId: string; until: string; status?: string }
/** Extra listings on the listing calendar: one Dodo subscription = `qty` listings, valid while paid. */
export interface ListingSlot { subscriptionId: string; qty: number; until: string; status?: string }
/** Extra listings paid for right now (sum over the running subscriptions). */
export const activeExtraListings = (ws: Pick<Workspace, "extraListings">, now = new Date()) => (ws.extraListings ?? []).filter((x) => new Date(x.until).getTime() > now.getTime()).reduce((n, x) => n + Math.max(0, Math.floor(x.qty) || 0), 0);
/** Rocco Agency: one agency subscription = a block of seats (the quantity paid for), valid while paid. */
export interface AgencySlot { subscriptionId: string; seats: number; until: string; status?: string; addon?: boolean }

/** Rocco Agency seats still paid for (sum over the team's agency subscriptions). */
export const activeAgencySeats = (ws: Pick<Workspace, "agencySubs">, now = new Date()) => (ws.agencySubs ?? []).filter((x) => new Date(x.until).getTime() > now.getTime()).reduce((t, x) => t + x.seats, 0);
export interface RemovedAccount { id: string; name: string; country?: string; connectedAt?: string; removedAt: string; by?: string }

/** Extra account subscriptions still paid for. */
export const activeExtras = (ws: Workspace, now = new Date()) => (ws.extraAccounts ?? []).filter((x) => new Date(x.until).getTime() > now.getTime()).length;

/** Removed accounts whose slot is still held (removed < 30 days ago, and not a same-day "wrong account" removal). */
export function heldSlots(ws: Workspace, now = new Date()): RemovedAccount[] {
  const connected = new Set((ws.amazon?.accounts ?? []).map((a) => a.id)); // re-adding the same account reuses its own slot
  return (ws.removedAccounts ?? []).filter((r) => {
    if (connected.has(r.id)) return false;
    const removed = new Date(r.removedAt).getTime();
    const quick = r.connectedAt && removed - new Date(r.connectedAt).getTime() < DAY;
    return !quick && now.getTime() - removed < SWAP_COOLDOWN_DAYS * DAY;
  });
}

/**
 * How many Amazon accounts the team may connect. Rocco Agency: the seats paid for (kept in step with the agency
 * subscriptions by lib/billing.ts; no extra-account product). Everyone else: 3 + paid extras.
 */
export function accountLimit(ws: Workspace, now = new Date()) {
  if (tierOf(ws) === "agency") return activeAgencySeats(ws, now) || ws.seats || AGENCY.minSeats;
  // Rocco Logs: per account, the accounts paid for (lib/billing.ts sets ws.seats from the checkout quantity).
  if (tierOf(ws) === "logs") return Math.max(ws.seats ?? 0, LOGS.minSeats);
  return INCLUDED_ACCOUNTS + activeExtras(ws, now);
}

/** How many slots are in use and whether one more account fits. `reconnect` of an existing account always fits. */
export function slotState(ws: Workspace, now = new Date()) {
  const connected = ws.amazon?.accounts?.length ?? 0;
  const held = heldSlots(ws, now);
  const used = connected + held.length;
  const limit = accountLimit(ws, now);
  const nextFree = held.map((r) => new Date(new Date(r.removedAt).getTime() + SWAP_COOLDOWN_DAYS * DAY)).sort((a, b) => a.getTime() - b.getTime())[0];
  return { connected, held: held.length, used, limit, canAdd: used < limit, nextFree: nextFree?.toISOString() };
}

/**
 * Each connected account gets a name no other account in the team has. Jobs, settings and the change log are keyed by
 * this name, so two accounts called "Acme Home" (US and UK) would otherwise share one log: a cross-account leak.
 * The second gets its marketplace added ("Acme Home (GB)"), then a number if that's taken too.
 */
export function uniqueAccountName(accounts: { id: string; name: string }[], id: string, name: string, country: string): string {
  const taken = new Set(accounts.filter((a) => a.id !== id).map((a) => a.name.toLowerCase()));
  const base = (name || "Amazon account").trim().slice(0, 70);
  if (!taken.has(base.toLowerCase())) return base;
  const withCountry = `${base} (${country})`;
  if (!taken.has(withCountry.toLowerCase())) return withCountry;
  for (let i = 2; ; i++) { const n = `${withCountry} ${i}`; if (!taken.has(n.toLowerCase())) return n; }
}

/**
 * What a disconnect deletes: Rocco's cached copies of one account's Amazon data (daily numbers, products, ad groups,
 * stock and Buy Box, health / vendor / brand data, tidy plans) plus its client portal link and report schedule.
 * Other accounts are untouched; the change log stays.
 */
export function forgetAccountData(ws: Workspace, id: string): void {
  const drop = <T,>(m: Record<string, T> | undefined) => { if (m) delete m[id]; };
  drop(ws.amazon?.daily); drop(ws.amazon?.products); drop(ws.amazon?.adGroups);
  drop(ws.reseller?.stock); drop(ws.reseller?.buybox); drop(ws.reseller?.rules); drop(ws.reseller?.repricer);
  if (ws.reseller?.history) drop(ws.reseller.history as Record<string, unknown>);
  drop(ws.extra); drop(ws.tidy); drop(ws.portals); drop(ws.clientReports);
}

/** How to take Rocco's access away at the source too (Amazon's own app authorisation, and DataDoe). */
export const REVOKE_STEPS = "To also take back Amazon's authorization: Seller Central (or Vendor Central) → Settings → User Permissions → Manage Your Apps, and Amazon Ads → Settings → Manage API access → remove DataDoe.";
