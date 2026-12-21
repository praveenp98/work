import Papa from "papaparse";
import { exportCsv, findSource, splitBySeller, type Pull } from "./datadoe-sync";
import { writeMonthBullet } from "./listing-copy";
import { undoListingEdit, writeListingField, type CopyField } from "./listing-write";
import { fetchListings, type Listing } from "./listings";
import { PRO_PULLS, rankProducts } from "./pro-tactics";
import { baForRank } from "./rank-data";
import { baRows } from "./rules/rank";
import { applyPlan, cleanOwnEvent, listingResult, OWN, parseSqp, planDue, planListing, type CalListing, type ListingPlan, type ListingResult, type OwnEvent, type SqpWeek, type ToolSearch } from "./rules/listing-calendar";
import { marketOf } from "./season";
import { activeExtraListings } from "./accounts";
import { LISTINGS } from "./tier";
import type { ConnectedAccount, Store, Workspace } from "./store/types";

/**
 * Listing calendar, the parts that read Amazon and write the listing (docs/LISTING-CALENDAR.md). The plan itself is
 * pure (lib/rules/listing-calendar.ts). Reads are DataDoe exports only (SQP this month + last month, the same weeks
 * last year, Brand Analytics). Writes happen only in publishMonth, after the seller's yes, through the one listing
 * write path (lib/listing-write.ts) with Undo.
 */

export type MonthStatus = "draft" | "approved" | "live" | "skipped" | "undone";
export interface ListingMonth {
  month: string;
  at: string;
  plan: ListingPlan;
  /** This month's text: bullets (re-ordered, one new) and backend terms. */
  draft: { bullets: string[]; keywords: string; newBullet?: number };
  /** The live text when Rocco planned it: Undo puts this back, and publishing refuses if the listing changed since. */
  before: { title: string; bullets: string[]; keywords: string; brand?: string };
  status: MonthStatus;
  editIds: string[];
  approvedBy?: string;
  liveAt?: string;
  /** Which parts went live. */
  parts?: ("bullets" | "keywords")[];
  result?: ListingResult & { checkedAt: string };
}
export interface ListingMonthPast { month: string; status: MonthStatus; liveAt?: string; result?: ListingMonth["result"] }

/** Products planned per account each month (the best sellers): 3 in the plan, plus any extra listings bought. */
export const CAL_PRODUCTS = LISTINGS.listings;
export const calProducts = (ws: Pick<Workspace, "extraListings">, now = new Date()) => CAL_PRODUCTS + activeExtraListings(ws, now);
/** SQP for this month + last month: 9 weekly rows per search. */
const SQP_9W: Pull = { ...PRO_PULLS.sqp, days: 63 };
const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

async function rows(accountId: string, p: Pull, now: Date, range?: { from: string; to: string }): Promise<Record<string, unknown>[]> {
  const src = await findSource(accountId, p);
  if (!src) return [];
  const csv = await exportCsv([accountId], src, p, now, range);
  return splitBySeller(Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data, [accountId]).get(accountId) ?? [];
}

export const monthsOf = (ws: Workspace, accountId: string): Record<string, ListingMonth> => ws.amazon?.listingPlan?.[accountId] ?? {};

/** Does this account need a run today: a plan due, or a live change waiting for its 14- or 28-day check? */
export function accountDue(ws: Workspace, account: ConnectedAccount, now = new Date()): boolean {
  const items = rankProducts(ws.amazon?.products?.[account.id]?.items ?? []).slice(0, calProducts(ws, now));
  if (!items.length) return false;
  const months = monthsOf(ws, account.id);
  if (items.some((p) => planDue(months[p.sku], marketOf(account.country), now, { events: ws.amazon?.listingEvents?.[account.id], sku: p.sku }))) return true;
  return Object.values(months).some((m) => resultDue(m, now));
}

export function resultDue(m: ListingMonth, now: Date): boolean {
  if (m.status !== "live" || !m.liveAt) return false;
  const age = (now.getTime() - Date.parse(m.liveAt)) / DAY;
  if (age < 14) return false;
  if (!m.result) return true;
  return m.result.days === 14 && age >= 28 && now.getTime() - Date.parse(m.result.checkedAt) > DAY;
}

const toCal = (l: Listing): CalListing => ({ sku: l.sku, asin: (l.asin ?? "").toUpperCase(), title: l.title, bullets: l.bullets, keywords: l.keywords ?? "", brand: l.brand });

/**
 * Plan this month for the account's best sellers (and check last month's live changes). `force` re-plans even when a
 * plan isn't due (the seller's "Plan this month now"), but never over a month that's already live.
 * Saves ws.amazon.listingPlan[account]. Changes nothing in Amazon.
 */
export async function planAccount(store: Store, wsId: string, account: ConnectedAccount, now = new Date(), opts: { force?: boolean; sku?: string; tools?: ToolSearch[] } = {}): Promise<{ planned: string[]; checked: string[]; errors: string[] }> {
  const ws = await store.getWorkspaceById(wsId);
  const out = { planned: [] as string[], checked: [] as string[], errors: [] as string[] };
  if (!ws) return { ...out, errors: ["team not found"] };
  const market = marketOf(account.country);
  const all = rankProducts(ws.amazon?.products?.[account.id]?.items ?? []);
  const items = opts.sku ? all.filter((p) => p.sku === opts.sku) : all.slice(0, calProducts(ws, now));
  if (!items.length) return { ...out, errors: ["no products yet: profit per product fills in after the next data pull"] };
  const ownEvents: OwnEvent[] = ws.amazon?.listingEvents?.[account.id] ?? [];
  const prior = monthsOf(ws, account.id);
  const want = items.filter((p) => { const m = prior[p.sku]; const busy = m && m.month === ymd(now).slice(0, 7) && (m.status === "live" || m.status === "approved"); return !busy && (opts.force || planDue(m, market, now, { events: ownEvents, sku: p.sku })); });
  const check = Object.entries(prior).filter(([, m]) => resultDue(m, now));
  if (!want.length && !check.length) return out;

  // Reads: SQP 9 weeks, the same weeks last year, Brand Analytics. A table that's off comes back empty.
  let sqp: SqpWeek[] = [], ly: SqpWeek[] = [], ba: ReturnType<typeof baRows> = [];
  try { sqp = parseSqp(await rows(account.id, SQP_9W, now)); } catch (e) { out.errors.push(`sqp: ${e instanceof Error ? e.message.slice(0, 120) : "failed"}`); }
  if (want.length) {
    try { ly = parseSqp(await rows(account.id, PRO_PULLS.sqp, now, { from: ymd(new Date(now.getTime() - 400 * DAY)), to: ymd(new Date(now.getTime() - 365 * DAY)) })); } catch { /* no history that far back */ }
    try { ba = baRows(await baForRank(account.id, items, now)); } catch { /* Brand Analytics off or no Brand Registry */ }
  }

  const saved: Record<string, ListingMonth> = {};
  const past: Record<string, ListingMonthPast[]> = {};
  // Results for live changes (same 9-week export: 28 days before + up to 28 after).
  for (const [sku, m] of check) {
    const r = listingResult(sqp, m.liveAt!, now, m.plan.asin);
    if (r.verdict !== "not_enough_data" || !m.result) { saved[sku] = { ...m, result: { ...r, checkedAt: now.toISOString() } }; out.checked.push(sku); }
  }
  if (want.length) {
    const live = (await fetchListings(account.id, want.map((p) => p.sku)).catch(() => ({ listings: [] as Listing[] }))).listings;
    const ready: { p: (typeof want)[number]; l: Listing; cal: CalListing; plan: ListingPlan }[] = [];
    for (const p of want) {
      const l = live.find((x) => x.sku === p.sku);
      if (!l || !l.asin) { out.errors.push(`${p.sku}: Amazon didn't return the listing`); continue; }
      const cal = toCal(l);
      const plan = planListing({ listing: cal, sqp: sqp.filter((r) => r.asin === cal.asin), sqpLastYear: ly.filter((r) => r.asin === cal.asin), ba, market, now, own: ownEvents, tools: opts.tools });
      if (!plan) { out.errors.push(`${p.sku}: no search data yet (needs Search Query Performance or Brand Analytics in DataDoe, searches from a connected tool, or one of your own events)`); continue; }
      ready.push({ p, l, cal, plan });
    }
    // The new bullets, four at a time (extra listings would otherwise run past the route's 5 minutes).
    const written: (Awaited<ReturnType<typeof writeMonthBullet>> | null)[] = [];
    for (let i = 0; i < ready.length; i += 4) written.push(...(await Promise.all(ready.slice(i, i + 4).map((r) => writeMonthBullet(r.cal, r.plan, account.country).catch(() => null)))));
    for (const [i, { p, l, cal, plan }] of ready.entries()) {
      const draft = applyPlan(cal, plan, written[i] ?? undefined);
      const prev = saved[p.sku] ?? prior[p.sku];
      if (prev && prev.month !== plan.month && prev.status !== "draft") (past[p.sku] ??= []).push({ month: prev.month, status: prev.status, liveAt: prev.liveAt, result: prev.result });
      saved[p.sku] = { month: plan.month, at: now.toISOString(), plan, draft, before: { title: l.title, bullets: l.bullets, keywords: l.keywords ?? "", brand: l.brand }, status: "draft", editIds: [] };
      out.planned.push(p.sku);
    }
  }
  const fresh = (await store.getWorkspaceById(wsId)) ?? ws;
  fresh.amazon = { ...(fresh.amazon ?? { accounts: [] }) };
  fresh.amazon.listingPlan = { ...(fresh.amazon.listingPlan ?? {}), [account.id]: { ...(fresh.amazon.listingPlan?.[account.id] ?? {}), ...saved } };
  const hist = { ...(fresh.amazon.listingPlanPast ?? {}) };
  for (const [sku, list] of Object.entries(past)) hist[`${account.id}:${sku}`] = [...(hist[`${account.id}:${sku}`] ?? []), ...list].slice(-12);
  fresh.amazon.listingPlanPast = hist;
  await store.saveWorkspace(fresh);
  return out;
}

export interface PublishLine { part: "bullets" | "keywords"; ok: boolean; editId?: string; pending?: boolean; error?: string; warning?: string }

/**
 * Put this month's approved parts on the listing (after the seller's yes; the caller checks plan, role and access).
 * Refuses when the live listing changed since Rocco planned it, so nothing someone else wrote gets overwritten.
 */
export async function publishMonth(store: Store, ws: Workspace, account: ConnectedAccount, sku: string, parts: ("bullets" | "keywords")[], by: string, edited: { bullets?: string[]; keywords?: string } = {}): Promise<{ ok: boolean; lines: PublishLine[]; error?: string }> {
  const m = monthsOf(ws, account.id)[sku];
  if (!m || m.status !== "draft") return { ok: false, lines: [], error: m ? `This month's plan is already ${m.status}.` : "No plan for this product yet." };
  if (!parts.length) return { ok: false, lines: [], error: "Pick at least one part to change." };
  const cur = (await fetchListings(account.id, [sku])).listings[0];
  if (!cur) return { ok: false, lines: [], error: "Couldn't read the listing from Amazon right now, so nothing was changed." };
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x.trim() === (b[i] ?? "").trim());
  if (!same(cur.bullets, m.before.bullets) || (cur.keywords ?? "").trim() !== m.before.keywords.trim()) return { ok: false, lines: [], error: "The listing changed since Rocco planned this month, so nothing was changed. Plan this month again to start from the live text." };
  const lines: PublishLine[] = [];
  for (const part of parts) {
    const field: CopyField = part;
    const value = part === "bullets" ? (edited.bullets?.length ? edited.bullets : m.draft.bullets) : (edited.keywords?.trim() || m.draft.keywords);
    const r = await writeListingField(store, ws, account, sku, field, value, by, cur);
    lines.push({ part, ok: r.ok, editId: r.edit?.id, pending: r.edit?.status === "pending", error: r.ok ? undefined : r.error, warning: r.warnings?.[0] });
  }
  const done = lines.filter((l) => l.ok);
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const cur2 = fresh.amazon?.listingPlan?.[account.id]?.[sku];
  if (cur2 && done.length) {
    cur2.editIds = [...cur2.editIds, ...done.map((l) => l.editId!).filter(Boolean)];
    cur2.parts = done.map((l) => l.part);
    cur2.approvedBy = by;
    cur2.liveAt = new Date().toISOString();
    cur2.status = done.some((l) => l.pending) ? "approved" : "live";
    await store.saveWorkspace(fresh);
    ws.amazon = fresh.amazon;
  }
  return { ok: done.length > 0, lines, ...(done.length ? {} : { error: lines[0]?.error ?? "Nothing was changed." }) };
}

/** Put the old text back for every part of this month that went live. */
export async function undoMonth(store: Store, ws: Workspace, account: ConnectedAccount, sku: string): Promise<{ ok: boolean; error?: string }> {
  const m = monthsOf(ws, account.id)[sku];
  if (!m || !m.editIds.length || (m.status !== "live" && m.status !== "approved")) return { ok: false, error: "Nothing to undo this month." };
  const errors: string[] = [];
  for (const id of m.editIds) {
    const e = ws.amazon?.listingEdits?.find((x) => x.id === id);
    if (!e || e.status === "undone") continue;
    const r = await undoListingEdit(store, ws, account, id);
    if (!r.ok) errors.push(r.error ?? "failed");
  }
  if (errors.length) return { ok: false, error: errors[0] };
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const cur = fresh.amazon?.listingPlan?.[account.id]?.[sku];
  if (cur) { cur.status = "undone"; await store.saveWorkspace(fresh); ws.amazon = fresh.amazon; }
  return { ok: true };
}

/** The seller's own events for one account (launches, sales, a product's season). Changes nothing in Amazon. */
export async function addOwnEvent(store: Store, ws: Workspace, accountId: string, input: Record<string, unknown>): Promise<{ ok: boolean; events: OwnEvent[]; error?: string }> {
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const list = fresh.amazon?.listingEvents?.[accountId] ?? [];
  if (list.length >= OWN.max) return { ok: false, events: list, error: `You can keep ${OWN.max} events per account. Remove one first.` };
  const skus = (fresh.amazon?.products?.[accountId]?.items ?? []).map((p) => p.sku);
  const e = cleanOwnEvent(input, skus, `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`);
  if ("error" in e) return { ok: false, events: list, error: e.error };
  const next = [...list, e].sort((a, b) => a.date.localeCompare(b.date));
  fresh.amazon = { ...(fresh.amazon ?? {}), listingEvents: { ...(fresh.amazon?.listingEvents ?? {}), [accountId]: next } } as Workspace["amazon"];
  await store.saveWorkspace(fresh);
  ws.amazon = fresh.amazon;
  return { ok: true, events: next };
}

export async function removeOwnEvent(store: Store, ws: Workspace, accountId: string, id: string): Promise<{ ok: boolean; events: OwnEvent[] }> {
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const list = fresh.amazon?.listingEvents?.[accountId] ?? [];
  const next = list.filter((e) => e.id !== id);
  if (next.length === list.length) return { ok: false, events: list };
  fresh.amazon = { ...(fresh.amazon ?? {}), listingEvents: { ...(fresh.amazon?.listingEvents ?? {}), [accountId]: next } } as Workspace["amazon"];
  await store.saveWorkspace(fresh);
  ws.amazon = fresh.amazon;
  return { ok: true, events: next };
}

export async function skipMonth(store: Store, ws: Workspace, accountId: string, sku: string): Promise<boolean> {
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const cur = fresh.amazon?.listingPlan?.[accountId]?.[sku];
  if (!cur || cur.status !== "draft") return false;
  cur.status = "skipped";
  await store.saveWorkspace(fresh);
  ws.amazon = fresh.amazon;
  return true;
}
