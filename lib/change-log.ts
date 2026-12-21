import { randomUUID } from "node:crypto";
import { actionByType } from "./doe-actions";
import { HISTORY } from "./history";
import type { Pull } from "./datadoe-sync";
import { diffListings, LISTING_COLS, snapRows, type ListingSnap } from "./rules/log-diff";
import { historyEntries, logId } from "./rules/log-history";
import { matchEntries, mergeLog, reportId, roccoEntries, type LogRow } from "./rules/log-merge";
import { isArea, type LogArea, type LogEntry } from "./rules/log-types";
import type { Store, Workspace } from "./store/types";

/**
 * Rocco Logs, the I/O side (docs/LOGS.md). Pure rules live in lib/rules/log-*.ts.
 *  - daily pull (lib/datadoe-sync.ts calls logExports + ingestLog): Amazon's ads change history (the first time a full
 *    year, then the last 3 days, overlapping) and the listing snapshot, two read-only exports per group of accounts
 *  - self-reports (connector tool log_change, Claude Code hook → /api/log/ingest): reportChange
 *  - the merged log for the page, the downloads and the connector: loadLog
 */
export const LISTINGS_PULL: Pull = { kind: "inventory", table: "amazon_listings_with_cogs", query: "listings", days: 1, shape: "latest_by_sku", optional: true, cols: Object.fromEntries(LISTING_COLS.map((c) => [c, c])) };
export const HISTORY_FIRST_DAYS = 365;
export const HISTORY_DAILY_DAYS = 3;
const DAY = 86_400_000;
const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10);

type Rows = Record<string, unknown>[];
type ExportFn = (pull: Pull, group: string[], range?: { from: string; to: string }) => Promise<Map<string, Rows>>;

/** The two exports for a group: history for accounts with Ads, the listing snapshot for every account. */
export async function logExports(exp: ExportFn, o: { adIds: string[]; ids: string[]; firstTime: (id: string) => boolean; now: Date }): Promise<{ history: Map<string, Rows>; listings: Map<string, Rows>; historyFrom: string }> {
  const back = o.adIds.some(o.firstTime) ? HISTORY_FIRST_DAYS : HISTORY_DAILY_DAYS;
  const range = { from: dayStr(o.now.getTime() - back * DAY), to: dayStr(o.now.getTime()) };
  const [history, listings] = await Promise.all([
    o.adIds.length ? exp({ ...HISTORY, optional: true }, o.adIds, range) : Promise.resolve(new Map<string, Rows>()),
    o.ids.length ? exp(LISTINGS_PULL, o.ids) : Promise.resolve(new Map<string, Rows>()),
  ]);
  return { history, listings, historyFrom: range.from };
}

const snapBrand = (accountId: string) => `log:${accountId}`;

/** Save one account's pull: history entries, listing changes since the last snapshot, and matches with reports. */
export async function ingestLog(store: Store, wsId: string, accountId: string, d: { history?: Rows; listings?: Rows; names?: Map<string, string> }, now = new Date()): Promise<{ history: number; listings: number }> {
  const out: LogEntry[] = [];
  const hist = d.history?.length ? historyEntries(d.history, { workspaceId: wsId, accountId, names: d.names }) : [];
  out.push(...hist);
  let diffs: LogEntry[] = [];
  if (d.listings?.length) {
    const next: ListingSnap = { at: now.toISOString(), rows: snapRows(d.listings) };
    const prev = (await store.listSnapshots(wsId, { brand: snapBrand(accountId), kind: "listings", limit: 1 }))[0]?.extra?.listings;
    diffs = diffListings(prev, next, { workspaceId: wsId, accountId });
    // A new snapshot only when something changed (or there's none yet): the latest one is always the current state.
    if (!prev || diffs.length) await store.addSnapshot({ id: randomUUID(), workspaceId: wsId, brand: snapBrand(accountId), kind: "listings", createdAt: next.at, headline: `${Object.keys(next.rows).length} listings`, stats: { skus: Object.keys(next.rows).length, changes: diffs.length }, extra: { listings: next } });
    out.push(...diffs);
  }
  if (out.length) await store.saveLogEntries(out, "ignore");
  // Match reports from the last two days with what Amazon just recorded, and keep the pair on both rows.
  if (out.length) {
    const since = new Date(now.getTime() - 2 * DAY).toISOString();
    const recent = await store.listLogEntries(wsId, { accountId, since, limit: 2000 });
    const reported = recent.filter((e) => e.source === "reported" && !e.matchId);
    const observed = recent.filter((e) => (e.source === "amazon_history" || e.source === "snapshot_diff") && !e.matchId);
    const pairs = matchEntries(observed, reported);
    const upd: LogEntry[] = [];
    for (const [o, c] of pairs) {
      const oe = observed.find((x) => x.id === o)!, ce = reported.find((x) => x.id === c)!;
      upd.push({ ...oe, matchId: c }, { ...ce, matchId: o });
    }
    if (upd.length) await store.saveLogEntries(upd, "merge");
  }
  return { history: hist.length, listings: diffs.length };
}

/** "Before Rocco" read once at connect (lib/history.ts) → log entries, for accounts whose daily history isn't in yet. */
function pastEntries(ws: Workspace, accountId: string): LogEntry[] {
  const h = ws.history?.[accountId];
  if (!h) return [];
  const area = (k: string): LogArea => (k === "created" || k === "name" ? "campaign" : isArea(k) ? k : "other");
  return h.changes.map((c) => ({
    id: logId("hp", accountId, c.at, c.kind, c.campaign, c.entity, c.to), workspaceId: ws.id, accountId, at: c.at, area: area(c.kind),
    entity: c.campaign && c.entity === "campaign" ? c.campaign : c.entity, campaign: c.campaign, from: c.from, to: c.to, source: "amazon_history" as const,
    ...(c.byRule ? { tool: "Amazon budget rule" } : {}), raw: { imported: true },
  }));
}

/** The merged log: Rocco's changes + reports + what Amazon recorded, newest first. */
export async function loadLog(store: Store, ws: Workspace, o: { since?: string; accountId?: string; limit?: number } = {}): Promise<LogRow[]> {
  const accounts = (ws.amazon?.accounts ?? []).filter((a) => !o.accountId || a.id === o.accountId);
  const [stored, actions, writes] = await Promise.all([
    store.listLogEntries(ws.id, { since: o.since, accountId: o.accountId, limit: o.limit ?? 3000 }),
    store.listActions(ws.id, { limit: 500 }),
    store.listWrites(ws.id, { since: o.since, accountId: o.accountId, limit: 500 }),
  ]);
  const mine = roccoEntries({ workspaceId: ws.id, accounts, actions, listingEdits: ws.amazon?.listingEdits, writes, typeLabel: (t) => actionByType(t)?.what });
  const withHistory = new Set(stored.filter((e) => e.source === "amazon_history").map((e) => e.accountId));
  const past = accounts.filter((a) => !withHistory.has(a.id)).flatMap((a) => pastEntries(ws, a.id));
  const ok = new Set(accounts.map((a) => a.id));
  const all = [...stored, ...mine, ...past].filter((e) => ok.has(e.accountId) && (!o.since || e.at >= o.since));
  return mergeLog(all);
}

// ---------- self-reports ----------
export interface ReportInput { account?: string; area?: string; entity?: string; entityId?: string; campaign?: string; from?: string; to?: string; tool?: string; why?: string; who?: string; at?: string; via?: string }
const clip = (v: unknown, n: number) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n) : "");
/** Words that mean someone pasted a secret: never stored. */
const SECRET = /\b(sk-[a-z0-9_-]{8,}|rw_[a-z0-9]{24}|bearer\s+[a-z0-9._-]{12,}|api[_-]?key\s*[:=]|password\s*[:=]|amzn1\.[a-z]+\.[a-z0-9.-]{20,})/i;

/** Check a report and turn it into an entry (pure apart from the clock). */
export function reportEntry(ws: Workspace, x: ReportInput, now = new Date()): LogEntry | { error: string } {
  const accounts = ws.amazon?.accounts ?? [];
  const want = clip(x.account, 80).toLowerCase();
  const account = (want ? accounts.find((a) => a.id.toLowerCase() === want || a.name.toLowerCase() === want) : undefined) ?? (accounts.length === 1 ? accounts[0] : undefined);
  if (!account) return { error: accounts.length ? `Say which account: ${accounts.map((a) => a.name).join(", ")}.` : "Connect an Amazon account to Rocco first." };
  const area = clip(x.area, 20).toLowerCase();
  if (!isArea(area)) return { error: "area must be one of: bid, budget, state, target, negative, campaign, placement, listing, price, aplus, images, promo, stock, other." };
  const entity = clip(x.entity, 160);
  if (!entity) return { error: "Say what changed (entity): the keyword, campaign, SKU or ASIN." };
  const tool = clip(x.tool, 60);
  if (!tool) return { error: "Say which tool made the change (tool), e.g. \"Helium 10\", \"Amazon Ads MCP\", \"Seller Central\"." };
  const fields = { entity, entityId: clip(x.entityId, 80), campaign: clip(x.campaign, 160), from: clip(x.from, 600), to: clip(x.to, 600), why: clip(x.why, 400), who: clip(x.who, 80), tool };
  if (Object.values(fields).some((v) => SECRET.test(v))) return { error: "That looks like it contains a key or password. Leave secrets out of the log." };
  let at = now;
  if (x.at) {
    const t = Date.parse(String(x.at));
    if (!Number.isFinite(t)) return { error: "at must be a date and time (ISO 8601)." };
    if (t > now.getTime() + 10 * 60_000 || t < now.getTime() - 7 * DAY) return { error: "at must be within the last 7 days." };
    at = new Date(t);
  }
  const iso = at.toISOString();
  const field = area === "listing" ? (/title/i.test(entity) ? "title" : /bullet/i.test(entity) ? "bullets" : /search term|keyword|backend/i.test(entity) ? "keywords" : /descr/i.test(entity) ? "description" : undefined) : area === "price" ? "price" : undefined;
  return {
    id: reportId(account.id, iso, area, entity, fields.to, tool), workspaceId: ws.id, accountId: account.id, at: iso, area,
    entity, ...(fields.entityId ? { entityId: fields.entityId } : {}), ...(fields.campaign ? { campaign: fields.campaign } : {}),
    ...(fields.from ? { from: fields.from } : {}), ...(fields.to ? { to: fields.to } : {}), source: "reported", tool,
    ...(fields.who ? { who: fields.who } : {}), ...(fields.why ? { why: fields.why } : {}),
    raw: { via: clip(x.via, 40) || "connector", ...(field ? { field } : {}) },
  };
}

export async function reportChange(store: Store, ws: Workspace, x: ReportInput, now = new Date()): Promise<LogEntry | { error: string }> {
  const e = reportEntry(ws, x, now);
  if ("error" in e) return e;
  await store.saveLogEntries([e], "ignore");
  return e;
}
