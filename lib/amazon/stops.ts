import { randomUUID } from "node:crypto";
import { getStore } from "../store";
import type { AmazonStop, Store, Workspace } from "../store/types";

/**
 * Global stop (Amazon Agent Policy): if Amazon asks us to stop, every Amazon read and write Rocco asks DataDoe for
 * halts for one Amazon account, one organisation (workspace) or everyone, within one minute.
 *
 * How it stays under a minute without a redeploy: stops live in the database (amazon_stops). Every DataDoe call goes
 * through `assertAmazonOpen()` (lib/datadoe.ts, lib/datadoe-sync.ts), which reads the active stops at most every
 * STOP_CACHE_MS (30 s) per server instance. A new stop is therefore seen by every instance within 30 s.
 * Every stop and lift is kept (never deleted) and also written to the events log.
 *
 * DataDoe's own scheduled fetches: `applyStop` also deletes Rocco's recurring exports for the accounts in scope. DataDoe's
 * regular Amazon fetch is theirs and has no pause API (DataDoe, Dec 8): it ends only when the account is deleted at
 * DataDoe (`deleteDoeAccount`, done on disconnect) or by emailing contact@datadoe.com (no time promised).
 * ROCCO_WRITES_OFF=1 (env) stays as a second switch for writes.
 */
export const STOP_CACHE_MS = 30_000;

let cache: { at: number; stops: AmazonStop[] } | null = null;
export const resetStopCache = () => { cache = null; };

export async function activeStops(store: Store | null = getStore(), now = Date.now()): Promise<AmazonStop[]> {
  if (cache && now - cache.at < STOP_CACHE_MS) return cache.stops;
  if (!store) return [];
  try {
    const stops = (await store.listStops()).filter((s) => !s.liftedAt);
    cache = { at: now, stops };
    return stops;
  } catch (e) {
    // Fail closed for writes would block everyone if Supabase blips; keep the last known list instead (or none).
    console.warn(`[stops] couldn't read stops: ${String(e).slice(0, 120)}`);
    return cache?.stops ?? [];
  }
}

/** Pure: the stop that applies to this organisation / account, if any. */
export function stoppedFor(stops: AmazonStop[], at: { workspaceId?: string; accountIds?: string[] }): AmazonStop | null {
  for (const s of stops) {
    if (s.liftedAt) continue;
    if (s.scope === "all") return s;
    if (s.scope === "org" && at.workspaceId && s.target === at.workspaceId) return s;
    if (s.scope === "account" && at.accountIds?.includes(s.target)) return s;
  }
  return null;
}

export class AmazonStopped extends Error {
  constructor(public stop: AmazonStop) { super(`Amazon access is stopped (${stop.scope}${stop.scope === "all" ? "" : `: ${stop.target}`}). Nothing was read or changed.`); }
}

/** Throws AmazonStopped when a stop covers this call. Every DataDoe call runs this first. */
export async function assertAmazonOpen(at: { workspaceId?: string; accountIds?: string[] }): Promise<void> {
  const s = stoppedFor(await activeStops(), at);
  if (s) throw new AmazonStopped(s);
}

/** Accounts of a workspace that a stop covers (cron skips them before pulling). */
export function stoppedAccounts(stops: AmazonStop[], ws: Pick<Workspace, "id" | "amazon">): Set<string> {
  const ids = (ws.amazon?.accounts ?? []).map((a) => a.id);
  return new Set(ids.filter((id) => stoppedFor(stops, { workspaceId: ws.id, accountIds: [id] })));
}

export async function createStop(store: Store, s: { scope: AmazonStop["scope"]; target?: string; reason: string; by: string }, now = new Date()): Promise<AmazonStop> {
  if (s.scope !== "all" && !s.target) throw new Error("A stop for one organisation or account needs its id.");
  const stop: AmazonStop = { id: randomUUID(), scope: s.scope, target: s.scope === "all" ? "*" : s.target!, reason: s.reason.slice(0, 500), requestedBy: s.by.slice(0, 120), createdAt: now.toISOString() };
  await store.saveStop(stop);
  resetStopCache(); // this instance sees it at once; others within STOP_CACHE_MS
  return stop;
}

export async function liftStop(store: Store, id: string, by: string, now = new Date()): Promise<AmazonStop | null> {
  const s = (await store.listStops()).find((x) => x.id === id);
  if (!s || s.liftedAt) return s ?? null;
  s.liftedAt = now.toISOString();
  s.liftedBy = by.slice(0, 120);
  await store.saveStop(s);
  resetStopCache();
  return s;
}
