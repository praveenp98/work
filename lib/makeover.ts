import { tierOf } from "./tier";
import type { Workspace } from "./store/types";

/**
 * Listing makeovers (decided Dec 6): $19 per listing; Hire Rocco and Rocco Agency include 10 free.
 * A makeover = one product (account + SKU) getting new images: every render for a product already counted is free,
 * so a seller can re-roll and pick without spending another. Bought ones come from the $19 Dodo product
 * (DODO_PRODUCT_ID_MAKEOVER, one per payment, lib/billing.ts). Reseller teams don't get the image studio.
 */
export const MAKEOVER = { priceUsd: 19, included: 10 } as const;

export const makeoverKey = (account: string, sku: string) => `${account}:${sku}`;
export const includedMakeovers = (ws: Pick<Workspace, "tier">) => (tierOf(ws) === "reseller" ? 0 : MAKEOVER.included);

export function makeoverState(ws: Pick<Workspace, "tier" | "makeovers">) {
  const used = ws.makeovers?.used ?? [];
  const bought = ws.makeovers?.paid?.length ?? 0;
  const total = includedMakeovers(ws) + bought;
  return { used: used.length, total, left: Math.max(0, total - used.length), included: includedMakeovers(ws), bought };
}

/** May this product get a render? Already counted → yes (free). Else only if one is left. */
export function canMakeover(ws: Pick<Workspace, "tier" | "makeovers">, account: string, sku: string): boolean {
  if ((ws.makeovers?.used ?? []).includes(makeoverKey(account, sku))) return true;
  return makeoverState(ws).left > 0;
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
