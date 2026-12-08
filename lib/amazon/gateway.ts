import { randomUUID } from "node:crypto";
import { actionByType, itemCount } from "../doe-actions";
import type { WriteLog } from "../store/types";
import { blocking, complianceIssues, complianceMessage, listingText } from "../listing-compliance";
import { HARD_CAPS } from "./caps";
import { currentGuard, type Guard } from "./guard";
import { assertAmazonOpen, AmazonStopped } from "./stops";

/**
 * The Amazon gateway (Agent Policy). `runAction` in lib/datadoe.ts is the only function that sends anything to
 * DataDoe's Actions endpoint, and it calls `gate()` first and `recordWrite()` after. Every Amazon change in Rocco
 * (one-tap jobs, autopilot, undo, listings, A+, prices, restock, new campaigns, tidy, "tell Rocco what to change")
 * goes through it. lib/agent-policy.test.ts fails if any other file posts to DataDoe's Actions endpoint.
 *
 * Checks, in order:
 *  1. global / organisation / account stop (reads too)          lib/amazon/stops.ts
 *  2. the account belongs to this organisation                  (no cross-account access)
 *  3. live writes only: an approval (person, auto-approve rule, undo)
 *  4. live writes only: the account isn't paused by the team
 *  5. live writes only: listing and A+ changes need a person's approval (never an auto rule)
 *  6. live writes only: listing text passes the compliance check (lib/listing-compliance.ts), undo excepted
 *  7. live writes only: prices stay inside the seller's min / max per SKU, need a minimum unless a person approved,
 *     and aren't changed at all on an account that uses a repricer (undo excepted)
 *  8. live writes only: at most HARD_CAPS.changesPerAccountPerDay items per account per 24 h
 * Size caps on bids, budgets and prices are checked on the proposal before it gets here (lib/amazon/caps.ts).
 */

const READ_SUFFIX = /_(FIND|GET|LIST|VALIDATE|VERIFY|PREVIEW|ESTIMATE|STATUS)$/;
/** Read types never change Amazon. Unknown types count as writes (safe default). */
export const isReadType = (type: string) => actionByType(type)?.mode === "R" || READ_SUFFIX.test(type);
/** Listing text, images and A+ (always a person's approval; lib/listing-compliance.ts runs before these). */
export const isListingWrite = (type: string) => !isReadType(type) && /^AMAZON_(LISTINGS|APLUS)_/.test(type) && !/PRICING/.test(type);

export interface GateRefusal { ok: false; error: string; refused: true; stopped?: boolean }

export async function gate(accountId: string, type: string, details: Record<string, unknown>, o: { dryRun?: boolean }): Promise<GateRefusal | null> {
  const g = currentGuard();
  const refuse = (error: string, stopped = false): GateRefusal => ({ ok: false, error, refused: true, ...(stopped ? { stopped } : {}) });
  try { await assertAmazonOpen({ workspaceId: g?.workspaceId, accountIds: [accountId] }); }
  catch (e) { if (e instanceof AmazonStopped) return refuse(e.message, true); throw e; }
  if (g && !g.accountIds.includes(accountId)) return refuse("That Amazon account isn't connected to this team, so nothing was read or changed.");
  if (isReadType(type) || o.dryRun) return null;
  if (!g || (g.approval.by === "system" && g.approval.why === "read")) return refuse("No approval for this change, so nothing was changed.");
  if (g.paused.includes(accountId)) return refuse("Changes are paused for this account. Turn changes back on to make it.");
  if (isListingWrite(type) && g.approval.by !== "person") return refuse("Listing and A+ changes always need a person's approval.");
  if (isListingWrite(type) && g.approval.by !== "undo") {
    const issues = complianceIssues(listingText(details));
    if (blocking(issues).length) return refuse(`Compliance check: ${complianceMessage(issues)} Nothing was changed.`);
  }
  if (type === "AMAZON_LISTINGS_PRICING_UPDATE") { const p = priceProblem(g, accountId, details); if (p) return refuse(p); }
  const n = itemCount(type, details);
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const today = (await g.store.listWrites(g.workspaceId, { accountId, since, limit: 2000 }).catch(() => [])).filter((w) => w.ok).reduce((t, w) => t + w.items, 0);
  if (today + n > HARD_CAPS.changesPerAccountPerDay) return refuse(`Safety limit: at most ${HARD_CAPS.changesPerAccountPerDay} changes a day in one account. The rest can go tomorrow.`);
  return null;
}

/** Price writes: inside min / max per SKU; a minimum is required unless a person or an undo approved; no repricer fights. */
export function priceProblem(g: Guard, accountId: string, details: Record<string, unknown>): string | null {
  if (g.approval.by === "undo") return null;
  if (g.repricer?.includes(accountId)) return "This account uses a repricer, so Rocco doesn't change prices there (it would fight the repricer).";
  const rules = g.priceRules?.[accountId] ?? {};
  const changes = Array.isArray(details.changes) ? (details.changes as { sku?: unknown; price?: unknown }[]) : [];
  for (const c of changes) {
    const sku = String(c.sku ?? ""), price = Number(c.price), r = rules[sku];
    if (!Number.isFinite(price) || price <= 0) return `Price for ${sku} looks wrong, so nothing was changed.`;
    if (!r?.min && g.approval.by !== "person") return `No minimum price is set for ${sku}, so Rocco won't change its price automatically.`;
    if (r?.min && price < r.min - 0.001) return `${sku}: ${price.toFixed(2)} is below your minimum ${r.min.toFixed(2)}.`;
    if (r?.max && price > r.max + 0.001) return `${sku}: ${price.toFixed(2)} is above your maximum ${r.max.toFixed(2)}.`;
  }
  return null;
}

const trim = (v: unknown) => { const s = JSON.stringify(v ?? null); return s.length <= 8000 ? v : { truncated: true, preview: s.slice(0, 8000) }; };

/** Log a live write (old + new values, approval) and its measurement date. Never throws. */
export async function recordWrite(accountId: string, type: string, details: Record<string, unknown>, r: { ok: boolean; id?: string; error?: string }, o: { previous?: unknown; code?: string }, g: Guard | undefined = currentGuard()): Promise<WriteLog | null> {
  if (!g || isReadType(type)) return null;
  const now = new Date();
  const w: WriteLog = {
    id: randomUUID(), workspaceId: g.workspaceId, accountId, type, at: now.toISOString(), items: itemCount(type, details),
    next: trim(details), ...(o.previous !== undefined ? { previous: trim(o.previous) } : {}), approval: g.approval, proposedBy: g.proposedBy,
    ok: r.ok, actionId: r.id, error: r.error?.slice(0, 300), measureAt: new Date(now.getTime() + 7 * 86_400_000).toISOString(), ...(o.code ? { code: o.code } : {}),
  };
  await g.store.addWrite(w).catch((e) => console.warn(`[gateway] write log failed: ${String(e).slice(0, 120)}`));
  return w;
}
