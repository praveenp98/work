import { randomUUID } from "node:crypto";
import { actionByType } from "./doe-actions";
import { HISTORY } from "./history";
import type { Pull } from "./datadoe-sync";
import { diffListings, LISTING_COLS, snapRows, type ListingSnap } from "./rules/log-diff";
import { historyEntries, logId } from "./rules/log-history";
import { aplusKeys, brandedEntries, diffAplus, promoEntries, type AplusState } from "./rules/log-feeds";
import { dedupeObserved, matchEntries, mergeLog, reportId, roccoEntries, type LogRow } from "./rules/log-merge";
import { settingsEntries } from "./rules/log-settings";
import { isArea, type LogArea, type LogEntry } from "./rules/log-types";
import type { Store, Workspace } from "./store/types";

/**
 * Rocco Logs, the I/O side (docs/LOGS.md). Pure rules live in lib/rules/log-*.ts.
 *  - daily pull (lib/datadoe-sync.ts calls logExports + ingestLog): Amazon's ads change history (the first time a full
 *    year, then the last 3 days, overlapping) and the listing snapshot, two read-only exports per group of accounts;
 *    every ~2 days the ads settings history (SP, SB and SD), promotion versions and branded content notices; weekly
 *    one A+ read Action per account
 *  - self-reports (connector tool log_change, Claude Code hook → /api/log/ingest): reportChange
 *  - the merged log for the page, the downloads and the connector: loadLog
 */
export const LISTINGS_PULL: Pull = { kind: "inventory", table: "amazon_listings_with_cogs", query: "listings", days: 1, shape: "latest_by_sku", optional: true, cols: Object.fromEntries(LISTING_COLS.map((c) => [c, c])) };
export const HISTORY_FIRST_DAYS = 365;
export const HISTORY_DAILY_DAYS = 3;
const DAY = 86_400_000;
const dayStr = (t: number) => new Date(t).toISOString().slice(0, 10);
const colsOf = (c: string[]) => Object.fromEntries(c.map((x) => [x, `_${x}`]));

/**
 * The extra Amazon feeds (Dec 21, docs/LOGS.md "Sources"), read every ~2 days with a 10-day window (overlapping, so no
 * pair of observations is missed; ids are deterministic, so overlap never doubles a row). All optional: a table that
 * isn't there or is switched off in DataDoe is skipped quietly (lib/datadoe-sync.ts optionalExport).
 */
const SNAP = ["checked_at", "source_requested_at"];
export const SETTINGS_PULLS = {
  campaigns: { kind: "sp_campaign", table: "amazon_ads_campaigns_history", query: "amazon_ads_campaigns_history", days: 10, shape: "daily", optional: true, cols: colsOf(["ad_campaign_id", "ad_campaign_name", "ad_campaign_type", "ad_campaign_state", "ad_campaign_budget_caps", "ad_campaign_optimization_placement_bid_adjustments", "ad_campaign_optimization_bid_strategy", ...SNAP]) },
  adGroups: { kind: "sp_campaign", table: "amazon_ads_ad_groups_history", query: "amazon_ads_ad_groups_history", days: 10, shape: "daily", optional: true, cols: colsOf(["ad_group_id", "ad_group_name", "ad_campaign_id", "ad_group_type", "ad_group_state", "ad_group_default_bid", ...SNAP]) },
  targets: { kind: "sp_campaign", table: "amazon_ads_targets_history", query: "amazon_ads_targets_history", days: 10, shape: "daily", optional: true, cols: colsOf(["ad_target_id", "ad_group_id", "ad_campaign_id", "ad_target_type", "ad_campaign_type", "ad_target_negative", "ad_target_state", "ad_target_bid", "ad_target_match_type", "ad_target_keyword", "ad_target_asin", ...SNAP]) },
} satisfies Record<string, Pull>;
export const PROMO_PULL: Pull = { kind: "business_report", table: "amazon_promotion_versions", query: "amazon_promotion_versions", days: 10, shape: "daily", optional: true, cols: colsOf(["promotion_id", "promotion_title", "promotion_type", "coupon_type", "status", "start_date", "end_date", "budget_value", "budget_currency", "benefit_discount_type", "benefit_percent_off", "benefit_amount_off", "benefit_currency", "selection_revision_id", "version_number", "version_source", "first_seen_at", "valid_from", "valid_from_is_observed_time"]) };
/** Off in DataDoe by default (Settings → Data): used once it's switched on. Brand Registry ASINs only. */
export const BRANDED_PULL: Pull = { kind: "inventory", table: "amazon_notifications_branded_item_content_change", query: "amazon_notifications_branded_item_content_change", days: 10, shape: "daily", optional: true, cols: colsOf(["asin", "event_time", "attributes_changed", "sp_api_notification_id"]) };
export const EXTRAS_EVERY_MS = 44 * 3_600_000;
export const EXTRAS_DAYS = 10;

type Rows = Record<string, unknown>[];
type ExportFn = (pull: Pull, group: string[], range?: { from: string; to: string }) => Promise<Map<string, Rows>>;
export interface ExtraRows { campaigns?: Rows; adGroups?: Rows; targets?: Rows; promos?: Rows; branded?: Rows }

/**
 * The exports for a group: history for accounts with Ads, the listing snapshot for every account (daily), and the
 * extra feeds for accounts that are due (every ~2 days). Any one failing leaves the others.
 */
export async function logExports(exp: ExportFn, o: { adIds: string[]; ids: string[]; firstTime: (id: string) => boolean; extrasDue?: (id: string) => boolean; now: Date }): Promise<{ history: Map<string, Rows>; listings: Map<string, Rows>; historyFrom: string; extras: Map<string, ExtraRows> }> {
  const back = o.adIds.some(o.firstTime) ? HISTORY_FIRST_DAYS : HISTORY_DAILY_DAYS;
  const range = { from: dayStr(o.now.getTime() - back * DAY), to: dayStr(o.now.getTime()) };
  const empty = () => Promise.resolve(new Map<string, Rows>());
  const safe = (p: Promise<Map<string, Rows>>) => p.catch(() => new Map<string, Rows>());
  const due = o.extrasDue ?? (() => false);
  const dueIds = o.ids.filter(due), dueAds = o.adIds.filter(due);
  const xr = { from: dayStr(o.now.getTime() - EXTRAS_DAYS * DAY), to: dayStr(o.now.getTime()) };
  const [history, listings, campaigns, adGroups, targets, promos, branded] = await Promise.all([
    o.adIds.length ? exp({ ...HISTORY, optional: true }, o.adIds, range) : empty(),
    o.ids.length ? exp(LISTINGS_PULL, o.ids) : empty(),
    dueAds.length ? safe(exp(SETTINGS_PULLS.campaigns, dueAds, xr)) : empty(),
    dueAds.length ? safe(exp(SETTINGS_PULLS.adGroups, dueAds, xr)) : empty(),
    dueAds.length ? safe(exp(SETTINGS_PULLS.targets, dueAds, xr)) : empty(),
    dueIds.length ? safe(exp(PROMO_PULL, dueIds, xr)) : empty(),
    dueIds.length ? safe(exp(BRANDED_PULL, dueIds, xr)) : empty(),
  ]);
  const extras = new Map<string, ExtraRows>();
  for (const id of dueIds) extras.set(id, { campaigns: campaigns.get(id), adGroups: adGroups.get(id), targets: targets.get(id), promos: promos.get(id), branded: branded.get(id) });
  return { history, listings, historyFrom: range.from, extras };
}

/** Feeds due for this account: never read, or last read more than ~44 h ago. */
export const extrasDue = (last: string | undefined, now: Date) => !last || now.getTime() - Date.parse(last) >= EXTRAS_EVERY_MS;

// ---------- weekly A+ read ----------
export const APLUS_EVERY_MS = 7 * DAY - 6 * 3_600_000;
export const APLUS_MAX_ASINS = 50;
type ReadAction = (accountId: string, type: string, details: Record<string, unknown>, o: { idempotencyKey: string }) => Promise<{ ok: boolean; id?: string; error?: string }>;
type WaitAction = (id: string, tries?: number) => Promise<{ status: string; result?: unknown } | null>;

/** The ASINs to read: from the listing snapshot (active ones first), at most 50 (one read Action). */
export function aplusAsins(rows: Rows | undefined, max = APLUS_MAX_ASINS): string[] {
  const seen = new Map<string, boolean>();
  for (const r of rows ?? []) {
    const a = String(r.child_asin ?? r.asin ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(a)) continue;
    const active = /^\s*active/i.test(String(r.listing_status ?? ""));
    seen.set(a, (seen.get(a) ?? false) || active);
  }
  return [...seen].sort((x, y) => Number(y[1]) - Number(x[1]) || x[0].localeCompare(y[0])).slice(0, max).map(([a]) => a);
}

/**
 * One read Action per account per week (AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND, 0.5 DataDoe AI tokens): which A+
 * document is live on each ASIN. Compared with last week's read = "A+ changed". Read-only; null when nothing was read.
 */
export async function readAplus(accountId: string, asins: string[], now: Date, deps: { run: ReadAction; wait: WaitAction }): Promise<AplusState | null> {
  if (!asins.length) return null;
  const r = await deps.run(accountId, "AMAZON_APLUS_CONTENT_PUBLISH_RECORDS_FIND", { asins }, { idempotencyKey: `rocco:${accountId}:logaplus:${dayStr(now.getTime())}` });
  if (!r.ok || !r.id) return null;
  const d = await deps.wait(r.id, 12);
  if (!d || /FAIL|ERROR|REJECT/i.test(d.status)) return null;
  const keys = aplusKeys(d.result);
  return keys ? { at: now.toISOString(), keys } : null;
}

const snapBrand = (accountId: string) => `log:${accountId}`;

/** Save one account's pull: history entries, listing changes since the last snapshot, and matches with reports. */
export async function ingestLog(store: Store, wsId: string, accountId: string, d: { history?: Rows; listings?: Rows; names?: Map<string, string>; extras?: ExtraRows; aplus?: { prev?: AplusState; next: AplusState; asins: string[] } }, now = new Date()): Promise<{ history: number; listings: number; settings: number; promos: number; branded: number; aplus: number }> {
  const out: LogEntry[] = [];
  const ctx = { workspaceId: wsId, accountId };
  const hist = d.history?.length ? historyEntries(d.history, { ...ctx, names: d.names }) : [];
  out.push(...hist);
  // Each extra feed on its own: one bad file never stops the others.
  const x = d.extras ?? {};
  const tryRule = (f: () => LogEntry[]) => { try { return f(); } catch (e) { console.warn(`[log] ${accountId}: ${e instanceof Error ? e.message : e}`); return []; } };
  const settings = x.campaigns?.length || x.adGroups?.length || x.targets?.length ? tryRule(() => settingsEntries({ campaigns: x.campaigns, adGroups: x.adGroups, targets: x.targets }, { ...ctx, names: d.names })) : [];
  const promos = x.promos?.length ? tryRule(() => promoEntries(x.promos!, ctx)) : [];
  const branded = x.branded?.length ? tryRule(() => brandedEntries(x.branded!, ctx)) : [];
  const aplus = d.aplus ? tryRule(() => diffAplus(d.aplus!.prev, d.aplus!.next, d.aplus!.asins, ctx)) : [];
  out.push(...settings, ...promos, ...branded, ...aplus);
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
    // Four days back: a settings diff can be seen ~48 h after the change it shows.
    const since = new Date(now.getTime() - 4 * DAY).toISOString();
    const recent = dedupeObserved(await store.listLogEntries(wsId, { accountId, since, limit: 3000 }));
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
  return { history: hist.length, listings: diffs.length, settings: settings.length, promos: promos.length, branded: branded.length, aplus: aplus.length };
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
