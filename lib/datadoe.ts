/**
 * DataDoe: Rocco's direct Amazon connection (docs/DATADOE.md). One DataDoe Organization (ours) holds every team's
 * Seller Central + Amazon Ads connection. A team connects with a single-use invite link; DataDoe sends the browser
 * back to /api/datadoe/callback with the new sellerOrVendorId. Key: DATADOE_API_KEY (header datadoe-api-key), server only.
 */
import { SITE } from "./site";
import { agentHeaders } from "./amazon/agent";
import { gate, recordWrite, isReadType } from "./amazon/gateway";
import { currentGuard } from "./amazon/guard";
import { assertAmazonOpen } from "./amazon/stops";

const BASE = (process.env.DATADOE_API_URL || "https://api.datadoe.com/api/v1").replace(/\/$/, "");
export const datadoeOn = () => !!process.env.DATADOE_API_KEY;

/** Account ids a DataDoe request is about (query or body), for the stop check. */
export function accountIdsOf(url: string, body?: unknown): string[] {
  const out = new Set<string>();
  for (const m of url.matchAll(/(?:sellerOrVendorIds?=|sellers-and-vendors\/)([0-9a-f-]{36})/gi)) out.add(m[1]);
  for (const m of url.matchAll(/sellerOrVendorIds=([0-9a-f,-]+)/gi)) m[1].split(",").forEach((x) => /^[0-9a-f-]{36}$/i.test(x) && out.add(x));
  if (typeof body === "string") {
    try {
      const b = JSON.parse(body) as { sellerOrVendorId?: unknown; sellerOrVendorIds?: unknown };
      if (typeof b.sellerOrVendorId === "string") out.add(b.sellerOrVendorId);
      if (Array.isArray(b.sellerOrVendorIds)) b.sellerOrVendorIds.forEach((x) => typeof x === "string" && out.add(x));
    } catch { /* not JSON */ }
  }
  return [...out];
}

/** Headers on every DataDoe call: our key + Rocco's automated-agent identity (lib/amazon/agent.ts). */
export const doeHeaders = (json = true): Record<string, string> => ({ "datadoe-api-key": process.env.DATADOE_API_KEY ?? "", ...agentHeaders(), ...(json ? { "content-type": "application/json" } : {}) });

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  // Global stop (lib/amazon/stops.ts): no DataDoe call for a stopped organisation or account, reads included.
  await assertAmazonOpen({ workspaceId: currentGuard()?.workspaceId, accountIds: accountIdsOf(path, init.body) });
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...doeHeaders(), ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`DataDoe ${res.status}: ${body.slice(0, 300)}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Seller product costs (COGS) → DataDoe, which nets them out of profit per SKU (POST /cogs, max 1000 rows). */
export const upsertCogs = (sellerOrVendorId: string, rows: Record<string, unknown>[]) =>
  call<{ sellerOrVendorId: string; upsertedCount: number }>("/cogs", { method: "POST", body: JSON.stringify({ sellerOrVendorId, cogsToUpsert: rows }) });

/** Products sold in the last 30 days with no COGS yet (GET /cogs/missing). */
export const missingCogs = (sellerOrVendorId: string) =>
  call<{ hasUploadedRows: boolean; missingItemsCount: number; items: { sku: string | null; childAsin: string | null; productName: string | null; unitsSold: number; reason: string }[] }>(`/cogs/missing?sellerOrVendorId=${encodeURIComponent(sellerOrVendorId)}&limit=200`);

export interface Invitation { id: string; invitationUrl: string; expiresAt: string }

/** One-time link (7 days) the team opens to connect Seller Central (+ optional Ads). `ref` = Rocco workspace id. */
export function createInvite(ref: string, opts: { name?: string; vendor?: boolean } = {}): Promise<Invitation> {
  return call<Invitation>("/util/sellers-and-vendors/invite", {
    method: "POST",
    body: JSON.stringify({
      name: (opts.name || `Rocco ${ref.slice(0, 8)}`).slice(0, 80),
      tenantType: opts.vendor ? "VENDOR" : "SELLER", // Vendor Central (1P) accounts connect the same way
      accessLevel: "READ_AND_WRITE", // Rocco makes approved changes; every write still needs the seller's approval in Rocco
      redirectUrl: `${SITE.url}/api/datadoe/callback?ref=${encodeURIComponent(ref)}`,
    }),
  });
}

export interface DoeConnection { id: string; name: string; initialLoadComplete: boolean; initialLoadStage?: string; needsReauthorization: boolean }
export interface DoeAccount {
  id: string; name: string; accountType: string; marketplaceCountryCode: string; rowCount: number;
  sellerCentralConnection: DoeConnection | null; amazonAdsConnection: DoeConnection | null;
}

export const getAccount = (id: string) => call<DoeAccount>(`/util/sellers-and-vendors/${encodeURIComponent(id)}`);
export const getInvitation = (id: string) => call<{ id: string; status: string; sellerOrVendorId?: string | null }>(`/util/sellers-and-vendors/invitations/${encodeURIComponent(id)}`);

/** Short human status for the dashboard. */
export function loadStatus(a: DoeAccount): string {
  const sc = a.sellerCentralConnection, ads = a.amazonAdsConnection;
  if (sc?.needsReauthorization || ads?.needsReauthorization) return "needs you to reconnect";
  const done = [sc, ads].filter(Boolean).every((c) => c!.initialLoadComplete);
  if (done) return "connected, data flowing";
  return "connected, first data loading (a few hours)";
}

export interface ActionResult { ok: boolean; id?: string; status?: string; error?: string; /** refused by Rocco's gateway (stop, pause, no approval, cap): nothing reached Amazon */ refused?: true; stopped?: boolean }

/** Wait for a live Action to finish (≤ ~90s) and return its final body (status, result, error). */
export async function waitForAction(id: string, tries = 30): Promise<{ status: string; result?: unknown; error?: unknown } | null> {
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, i === 0 ? 1500 : 3000));
    const res = await fetch(`${BASE}/actions/${encodeURIComponent(id)}`, { headers: doeHeaders(false), cache: "no-store" }).catch(() => null);
    if (!res?.ok) continue;
    const b = (await res.json().catch(() => null)) as { status?: string; result?: unknown; error?: unknown } | null;
    const status = String(b?.status ?? "");
    if (/COMPLET|SUCCE|DONE|FAIL|ERROR|REJECT|CANCEL/i.test(status)) return { status, result: b?.result, error: b?.error };
  }
  return null;
}

/**
 * Amazon's own words for a failed Action. DataDoe puts them in result.message ("Item 1: [FIELD_VALUE_CONTAINS_INVALID_
 * CHARACTERS] ... name contains invalid characters"), and error is often empty, which showed sellers ERROR "".
 */
export function amazonError(fin: { status: string; result?: unknown; error?: unknown }): string {
  const r = fin.result as { message?: unknown } | undefined;
  const msg = [typeof fin.error === "string" ? fin.error : fin.error ? JSON.stringify(fin.error) : "", typeof r?.message === "string" ? r.message : ""].filter(Boolean).join(" ");
  return (msg || fin.status).replace(/For Country : \w+, Error : /g, "").slice(0, 300);
}

/** First value of a key (e.g. "campaignId") anywhere in an Action result. */
export function findId(x: unknown, key: string): string | undefined {
  if (!x || typeof x !== "object") return undefined;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (k === key && (typeof v === "string" || typeof v === "number")) return String(v);
    const d = findId(v, key);
    if (d) return d;
  }
  return undefined;
}

/**
 * Run one DataDoe Action (POST /actions). dryRun validates for free without touching Amazon. idempotencyKey makes a
 * retried live write safe. Write Actions need the account's DataDoe access level to be Read and write.
 */
/**
 * DataDoe accepts idempotency keys of letters, digits and : _ . - only (a SKU with a space or "+" got a 400). Other
 * characters become "-", plus a short hash of the original so two different SKUs never share a key. Keys over 120
 * characters are cut and hashed too (cutting alone made "...:verify" and the live write share one key). Same input →
 * same key, so retries stay safe. Every DataDoe call with a key goes through runAction, which applies this.
 */
export const IDEM_MAX = 120;
export function idemKey(k: string): string {
  const clean = k.replace(/[^A-Za-z0-9:_.-]/g, "-");
  if (clean === k && k.length <= IDEM_MAX) return k;
  let h = 0x811c9dc5;
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 0x01000193) >>> 0;
  return `${clean.slice(0, 111)}.${h.toString(36)}`;
}

/**
 * The ONLY function that sends an Action to DataDoe (and so to Amazon). It runs the Agent Policy gateway first
 * (lib/amazon/gateway.ts: stop, own account, approval, pause, listing rule, daily cap) and logs every live write with
 * its old and new values and a measurement date. lib/agent-policy.test.ts fails if anything else posts to /actions.
 */
/**
 * Amazon Ads rejects some characters in names ("·" failed live on Dec 8: FIELD_VALUE_CONTAINS_INVALID_CHARACTERS, and
 * the free dry run didn't catch it). Every campaign, ad group and budget rule name Rocco sends goes through this:
 * dashes for dots and long dashes, symbols like ™ dropped, plain printable ASCII only, max 128 characters.
 */
export function adName(s: string): string {
  return s.replace(/[·•–—]/g, "-").replace(/[™®©]/g, "").normalize("NFKD").replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim().slice(0, 128);
}
const NAMED = /^AMAZON_ADS_.*(CAMPAIGNS|AD_GROUPS|BUDGET_RULES|PORTFOLIOS)_(ADD|UPDATE)$/;
function cleanNames(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(cleanNames);
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, v]) => [k, k === "name" && typeof v === "string" ? adName(v) : cleanNames(v)]));
}

export async function runAction(sellerOrVendorId: string, type: string, details: Record<string, unknown>, o: { dryRun?: boolean; idempotencyKey?: string; previous?: unknown; code?: string } = {}): Promise<ActionResult> {
  if (NAMED.test(type)) details = cleanNames(details) as Record<string, unknown>;
  // Kill switch (lib/security): ROCCO_WRITES_OFF=1 stops every live Amazon change at once. Dry runs still work.
  if (!o.dryRun && !isReadType(type) && process.env.ROCCO_WRITES_OFF === "1") return { ok: false, refused: true, error: "Changes are paused for a few minutes for maintenance. Nothing was changed." };
  const refused = await gate(sellerOrVendorId, type, details, o);
  if (refused) return refused;
  const res = await fetch(`${BASE}/actions`, {
    method: "POST",
    headers: doeHeaders(),
    body: JSON.stringify({ type, sellerOrVendorId, details, ...(o.dryRun ? { dryRun: true } : {}), ...(o.idempotencyKey ? { idempotencyKey: idemKey(o.idempotencyKey) } : {}) }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; actionId?: string; status?: string; message?: unknown };
  let out: ActionResult;
  if (!res.ok) out = { ok: false, error: `${res.status} ${JSON.stringify(body.message ?? body).slice(0, 240)}` };
  else {
    const status = String(body.status ?? "");
    out = /FAIL|ERROR|REJECT/i.test(status) ? { ok: false, status, error: status } : { ok: true, id: body.id ?? body.actionId, status };
  }
  if (!o.dryRun) await recordWrite(sellerOrVendorId, type, details, out, { previous: o.previous, code: o.code });
  return out;
}

/**
 * Raw dry-run validation body (the "tell Rocco what to change" planner reads Amazon's own validation messages).
 * Dry run only; same stop check and agent headers as runAction.
 */
export async function validateAction(sellerOrVendorId: string, type: string, details: Record<string, unknown>): Promise<{ res: Response | null; body: Record<string, unknown> }> {
  const refused = await gate(sellerOrVendorId, type, details, { dryRun: true });
  if (refused) return { res: null, body: { message: refused.error } };
  const res = await fetch(`${BASE}/actions`, { method: "POST", headers: doeHeaders(), body: JSON.stringify({ type, sellerOrVendorId, details, dryRun: true }), cache: "no-store" }).catch(() => null);
  return { res, body: res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {} };
}

/** Reconnect link when Amazon stopped accepting an account's authorization: same account, data and history. */
export function createReconnect(ref: string, accountId: string): Promise<Invitation> {
  return call<Invitation>(`/util/sellers-and-vendors/${encodeURIComponent(accountId)}/reconnect`, {
    method: "POST",
    body: JSON.stringify({ redirectUrl: `${SITE.url}/api/datadoe/callback?ref=${encodeURIComponent(ref)}` }),
  });
}

/**
 * Disconnect an account at DataDoe (DELETE /util/sellers-and-vendors/{id}, empty body on success; DataDoe, Dec 8).
 * Their fetches for it stop; rows and files are purged after 30 days unless another DataDoe user shares the connection.
 * Amazon's own app authorization stays: the seller removes DataDoe in Seller Central / Vendor Central / Amazon Ads.
 * Not routed through the stop gateway on purpose: deleting is how a stop becomes final, so a stop never blocks it.
 * `stillUsed` = another Rocco team still holds this id (we share one DataDoe key), in which case nothing is deleted.
 */
export async function deleteDoeAccount(id: string, stillUsed: boolean): Promise<"deleted" | "kept" | "failed"> {
  if (stillUsed) return "kept";
  try {
    const res = await fetch(`${BASE}/util/sellers-and-vendors/${encodeURIComponent(id)}`, { method: "DELETE", headers: doeHeaders(false), cache: "no-store" });
    if (res.ok || res.status === 404) return "deleted";
    console.warn(`[datadoe] delete ${id} → ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    return "failed";
  } catch (e) {
    console.warn(`[datadoe] delete ${id} failed: ${String(e).slice(0, 200)}`);
    return "failed";
  }
}

/** True when a Rocco team other than `exceptWs` still has this Amazon account connected. */
export async function doeAccountShared(store: { listAmazonWorkspaces(): Promise<{ id: string; amazon?: { accounts?: { id: string }[] } }[]> }, id: string, exceptWs: string): Promise<boolean> {
  const all = await store.listAmazonWorkspaces();
  return all.some((w) => w.id !== exceptWs && (w.amazon?.accounts ?? []).some((a) => a.id === id));
}
