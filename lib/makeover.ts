import { tierOf } from "./tier";
import type { Workspace } from "./store/types";

/**
 * Listing makeovers (decided Dec 6): $19 per listing; Hire Rocco and Rocco Agency include 10 free.
 * A makeover = one product (account + SKU) getting new images: every render for a product already counted is free,
 * so a seller can re-roll and pick without spending another. Bought ones come from the $19 Dodo product
 * (DODO_PRODUCT_ID_MAKEOVER, one per payment, lib/billing.ts). Reseller teams don't get the image studio.
 */
export const MAKEOVER = { priceUsd: 19, included: 10, listingsPerMonth: 1 } as const;

export const makeoverKey = (account: string, sku: string) => `${account}:${sku}`;
/** `plan` false = no paid Rocco plan (a seller who only uses the A+ skill in Claude): every listing is $19, none included. */
// Rocco Listings (Praveen, Dec 21): one full-listing makeover for every month on the plan, counted from the start
// (month 1 = 1, month 2 = 2, ...; unused ones carry over). ~$5.06 of AI each (17 images made twice + planning):
// $49/mo lands at ~73% margin, below the 80% rule; Praveen accepted that on Dec 21 ("73% is fine").
// Rocco Logs and Rocco Reseller include none; $19 each.
export function includedMakeovers(ws: Pick<Workspace, "tier"> & { hiredAt?: string }, plan = true, now = new Date()): number {
  const tier = tierOf(ws);
  if (!plan || tier === "reseller" || tier === "logs") return 0;
  if (tier !== "listings") return MAKEOVER.included;
  const start = ws.hiredAt ? Date.parse(ws.hiredAt) : NaN;
  const months = Number.isFinite(start) ? Math.floor(Math.max(0, now.getTime() - start) / (30 * 86_400_000)) + 1 : 1;
  return months * MAKEOVER.listingsPerMonth;
}

export function makeoverState(ws: Pick<Workspace, "tier" | "makeovers"> & { hiredAt?: string }, plan = true) {
  const used = ws.makeovers?.used ?? [];
  const bought = ws.makeovers?.paid?.length ?? 0;
  const total = includedMakeovers(ws, plan) + bought;
  return { used: used.length, total, left: Math.max(0, total - used.length), included: includedMakeovers(ws, plan), bought };
}

/** May this product get a render? Already counted → yes (free). Else only if one is left. */
export function canMakeover(ws: Pick<Workspace, "tier" | "makeovers"> & { hiredAt?: string }, account: string, sku: string, plan = true): boolean {
  if ((ws.makeovers?.used ?? []).includes(makeoverKey(account, sku))) return true;
  return makeoverState(ws, plan).left > 0;
}

/**
 * The A+ skill in Claude (Dec 14) for sellers without a plan: the images for ONE listing are made free so they can see
 * the page before paying; it costs $19 only when they approve putting it on Amazon. More listings need a bought one first.
 */
export const FREE_PREVIEWS = 1;
export function canPreview(ws: Pick<Workspace, "tier" | "makeovers"> & { hiredAt?: string }, account: string, sku: string, plan = true): boolean {
  if (canMakeover(ws, account, sku, plan)) return true;
  const seen = ws.makeovers?.previews ?? [];
  return seen.includes(makeoverKey(account, sku)) || seen.length < FREE_PREVIEWS;
}
export function notePreview(ws: Workspace, account: string, sku: string): void {
  const m = (ws.makeovers ??= { used: [], paid: [] });
  const k = makeoverKey(account, sku);
  if (!(m.previews ?? []).includes(k)) m.previews = [...(m.previews ?? []), k].slice(-50);
}

/** Count this product (mutates ws; the caller saves). Returns true if it was newly counted. */
export function useMakeover(ws: Workspace, account: string, sku: string, now = new Date()): boolean {
  const k = makeoverKey(account, sku);
  const m = (ws.makeovers ??= { used: [], paid: [] });
  if (m.used.includes(k)) return false;
  m.used = [...m.used, k];
  m.log = [...(m.log ?? []), { key: k, at: now.toISOString() }].slice(-500);
  return true;
}

/** A $19 makeover payment: +1 (idempotent by payment id); a refund or dispute takes it back. */
export function applyMakeoverPayment(ws: Workspace, paymentId: string, ok: boolean): void {
  const m = (ws.makeovers ??= { used: [], paid: [] });
  const paid = (m.paid ?? []).filter((p) => p !== paymentId);
  m.paid = ok ? [...paid, paymentId] : paid;
}
