import type { ListingEdit } from "../listings";
import type { Action, ConnectedAccount, WriteLog } from "../store/types";
import type { ProposalKind } from "./types";
import { logId } from "./log-history";
import type { LogArea, LogEntry, LogResult } from "./log-types";

/**
 * Rocco Logs, merging (pure). Two kinds of entries:
 *  - observed: what Amazon's data shows changed (amazon_history, snapshot_diff). Always true, never says who.
 *  - claimed:  what a tool says it did (rocco = Rocco's own log; reported = another tool through Claude / Claude Code).
 * A claimed entry and an observed one are the same change when they're in the same account, the same kind of change,
 * within ±6 hours, and nothing contradicts them (ids, campaign, new value). The log then shows one row with both
 * halves: who and why from the claim, Amazon's ids and old value from the observation.
 */
export const MATCH_WINDOW_MS = 6 * 3_600_000;

const AREA_OF: Record<ProposalKind, LogArea> = {
  negative: "negative", bid: "bid", budget: "budget", pacing: "budget", daypart: "budget", placement: "placement",
  harvest: "campaign", rank: "campaign", defense: "campaign", structure: "campaign", ads_down: "state", child: "state",
  price: "price", removal: "stock",
};
const RESULT: Record<Action["status"], LogResult> = { applied: "measuring", worked: "worked", no_effect: "no_effect", worse: "worse", not_enough_data: "not_enough_data", reverted: "reverted" };
const str = (n?: number) => (n == null || !Number.isFinite(n) ? undefined : String(Math.round(n * 100) / 100));

function typeArea(type: string): LogArea {
  if (/PRICING/.test(type)) return "price";
  if (/APLUS/.test(type)) return "aplus";
  if (/LISTINGS/.test(type)) return "listing";
  if (/BUDGET_RULE|BUDGET/.test(type)) return "budget";
  if (/TARGETS/.test(type)) return "target";
  if (/ADS_ADS_/.test(type)) return "state";
  if (/CAMPAIGNS|AD_GROUPS/.test(type)) return "campaign";
  if (/FBA|REMOVAL|INBOUND/.test(type)) return "stock";
  return "other";
}

/** Rocco's own changes (built from what Rocco already keeps: the change log, listing edits, the gateway write log). */
export function roccoEntries(o: { workspaceId: string; accounts: Pick<ConnectedAccount, "id" | "name">[]; actions: Action[]; listingEdits?: ListingEdit[]; writes?: WriteLog[]; typeLabel?: (type: string) => string | undefined }): LogEntry[] {
  const idOf = (brand: string) => o.accounts.find((a) => a.name === brand)?.id ?? "";
  const out: LogEntry[] = [];
  for (const a of o.actions) {
    const p = a.proposal;
    out.push({
      id: `rocco-a-${a.id}`, workspaceId: o.workspaceId, accountId: a.accountId ?? idOf(a.brand), at: a.appliedAt,
      area: AREA_OF[p.kind] ?? "other", entity: p.target || p.campaign || p.kind,
      entityId: p.ids?.keywordId ?? p.ids?.targetId ?? (p.kind === "budget" || p.kind === "pacing" || p.kind === "placement" ? p.ids?.campaignId : undefined),
      campaign: p.campaign || undefined, campaignId: p.ids?.campaignId,
      from: p.kind === "negative" ? undefined : str(p.current), to: p.kind === "negative" ? "negative" : str(p.proposed),
      source: "rocco", tool: "Rocco", who: a.approvedBy ?? (a.ruleId ? "auto-approve rule" : undefined), why: p.reason?.slice(0, 300),
      result: RESULT[a.status], raw: { code: a.code, actionId: a.id, kind: p.kind, valueMonthly: p.valueMonthly, saved: a.result?.savedEstimate },
    });
  }
  for (const e of o.listingEdits ?? []) {
    if (e.status === "failed") continue;
    const v = (x: string | string[]) => (Array.isArray(x) ? x.join(" • ") : x);
    const field = e.field === "keywords" ? "keywords" : e.field;
    out.push({
      id: `rocco-l-${e.id}`, workspaceId: o.workspaceId, accountId: e.account, at: e.at, area: "listing",
      entity: `${e.sku} ${field === "keywords" ? "backend search terms" : field === "attribute" ? (e.attribute ?? "attribute") : field}`, entityId: e.sku,
      from: v(e.before), to: v(e.after), source: "rocco", tool: "Rocco", who: e.by,
      result: e.status === "undone" ? "reverted" : "measuring", raw: { field, editId: e.id, asin: e.asin },
    });
  }
  const editsAt = (o.listingEdits ?? []).map((e) => ({ acct: e.account, t: Date.parse(e.at) }));
  for (const w of o.writes ?? []) {
    if (!w.ok || w.code) continue; // proposal-based writes are already in the change log
    if (w.approval.by === "system") continue;
    const t = Date.parse(w.at);
    if (/LISTINGS_UPDATE|LISTINGS_DETAILS_UPDATE/.test(w.type) && editsAt.some((x) => x.acct === w.accountId && Math.abs(x.t - t) < 10 * 60_000)) continue;
    const who = w.approval.by === "person" || w.approval.by === "undo" ? w.approval.who : w.approval.by === "rule" ? `auto-approve rule “${w.approval.rule}”` : undefined;
    out.push({
      id: `rocco-w-${w.id}`, workspaceId: o.workspaceId, accountId: w.accountId, at: w.at, area: typeArea(w.type),
      entity: o.typeLabel?.(w.type) ?? w.type, source: "rocco", tool: w.approval.by === "undo" ? "Rocco (undo)" : "Rocco",
      who, result: w.approval.by === "undo" ? "reverted" : undefined, raw: { type: w.type, items: w.items, writeId: w.id },
    });
  }
  return out;
}

// ---------- matching ----------
type Family = "bid" | "budget" | "state" | "placement" | "listing" | "price" | "structure" | "aplus" | "images" | "promo" | "other";
const familyOf = (a: LogArea): Family => (a === "target" || a === "negative" || a === "campaign" ? "structure" : a === "stock" ? "other" : a);
const normText = (s?: string) => (s ?? "").toLowerCase().replace(/[“”"'’]/g, "").replace(/\s+/g, " ").trim();
const asNum = (s?: string) => { const n = Number(String(s ?? "").replace(/[$£€¥₹,%\s]/g, "")); return s != null && s !== "" && Number.isFinite(n) ? n : null; };

export function sameValue(a?: string, b?: string): boolean {
  if (a == null || b == null) return false;
  const x = asNum(a), y = asNum(b);
  if (x != null && y != null) return Math.abs(x - y) <= Math.max(0.011, Math.abs(y) * 0.01);
  const p = normText(a), q = normText(b);
  if (!p || !q) return false;
  if (p === q) return true;
  const [lo, hi] = p.length < q.length ? [p, q] : [q, p];
  return lo.length >= 12 && hi.startsWith(lo.replace(/…$/, "")); // a report may carry a cut-off copy of long text
}

/** How strongly a claimed entry and an observed one look like the same change (0 = not the same). */
export function matchScore(o: LogEntry, c: LogEntry, windowMs = MATCH_WINDOW_MS): number {
  if (o.accountId !== c.accountId || !o.accountId) return 0;
  const fo = familyOf(o.area), fc = familyOf(c.area);
  if (fo !== fc || fo === "other") return 0;
  if (fo === "listing" && o.raw?.field && c.raw?.field && o.raw.field !== c.raw.field) return 0;
  const dt = Math.abs(Date.parse(o.at) - Date.parse(c.at));
  // Snapshot diffs are seen after the change: the claim must come before the snapshot, and after the observation
  // before it (raw.seenFrom: settings history ~48 h, the weekly A+ read) or within ~26 h (the daily listing snapshot).
  const seenFrom = typeof o.raw?.seenFrom === "string" ? Date.parse(o.raw.seenFrom) : NaN;
  const ok = o.source === "snapshot_diff"
    ? Date.parse(c.at) <= Date.parse(o.at) + windowMs && (Number.isFinite(seenFrom) ? Date.parse(c.at) >= seenFrom - windowMs : Date.parse(o.at) - Date.parse(c.at) <= 26 * 3_600_000)
    : dt <= windowMs;
  if (!ok) return 0;
  if (o.entityId && c.entityId && o.entityId !== c.entityId) return 0;
  if (o.campaign && c.campaign && normText(o.campaign) !== normText(c.campaign)) return 0;
  if (o.to != null && c.to != null && fo !== "structure" && !sameValue(o.to, c.to)) return 0;
  let score = 0;
  if (o.entityId && c.entityId) score += 2;
  if ((o.campaignId && c.campaignId && o.campaignId === c.campaignId) || (o.campaign && c.campaign)) score += 1;
  const eo = normText(o.entity), ec = normText(c.entity);
  if (eo && ec && (eo.includes(ec) || ec.includes(eo) || (c.entityId && eo.includes(normText(c.entityId))))) score += 1;
  if (sameValue(o.to, c.to)) score += 2;
  // A+ and promotions are few per week: a claim of the same kind inside the window is the same change.
  if ((fo === "aplus" || fo === "promo") && score < 2 && (!c.entityId || c.entityId === o.entityId)) score = 2;
  return score >= 2 ? score : 0;
}

/** Pairs (observed id → claimed id), best evidence first, then nearest in time; each entry used once. */
export function matchEntries(observed: LogEntry[], claimed: LogEntry[], windowMs = MATCH_WINDOW_MS): Map<string, string> {
  const pairs: { o: string; c: string; s: number; dt: number }[] = [];
  for (const c of claimed) for (const o of observed) {
    const s = matchScore(o, c, windowMs);
    if (s) pairs.push({ o: o.id, c: c.id, s, dt: Math.abs(Date.parse(o.at) - Date.parse(c.at)) });
  }
  pairs.sort((a, b) => b.s - a.s || a.dt - b.dt);
  const usedO = new Set<string>(), usedC = new Set<string>(), out = new Map<string, string>();
  for (const p of pairs) { if (usedO.has(p.o) || usedC.has(p.c)) continue; usedO.add(p.o); usedC.add(p.c); out.set(p.o, p.c); }
  return out;
}

/** One row of the merged log. */
export interface LogRow extends LogEntry {
  /** Seen in Amazon's own data (history or snapshot), not only claimed. */
  confirmed: boolean;
  /** Amazon recorded it and no tool claimed it: changed outside Rocco, tool unknown (unless Amazon named a rule). */
  outside: boolean;
  /** Observed entry id when this row is a match (for "Put it back" and Amazon's ids). */
  observedId?: string;
}

const isObserved = (e: LogEntry) => e.source === "amazon_history" || e.source === "snapshot_diff";

/**
 * Two of Amazon's sources can see the same change. Keep one:
 *  - an ads settings diff (snapshot_diff, raw.feed "ads_settings") that Amazon's change history already has
 *    (same account, entity id, kind of change and new value, inside the diff's "seen between" window) is dropped:
 *    the history row has the exact time. Sponsored Display has no history rows, so its diffs always stay.
 *  - a branded content notice (raw.feed "branded_content") for a listing field the daily snapshot also caught is
 *    dropped, and its exact time goes onto the snapshot row as raw.changedAt.
 */
export function dedupeObserved(entries: LogEntry[]): LogEntry[] {
  const hist = entries.filter((e) => e.source === "amazon_history" && e.raw?.feed !== "branded_content");
  const drop = new Set<string>();
  const out = new Map<string, LogEntry>();
  for (const e of entries) out.set(e.id, e);
  for (const d of entries) {
    if (d.source !== "snapshot_diff" || d.raw?.feed !== "ads_settings" || !d.entityId) continue;
    const from = Date.parse(String(d.raw.seenFrom ?? d.at)) - 3_600_000, to = Date.parse(d.at) + 3_600_000;
    const fam = familyOf(d.area);
    if (hist.some((h) => h.accountId === d.accountId && h.entityId === d.entityId && (familyOf(h.area) === fam || (d.area === "state" && h.area === "negative")) && sameValue(h.to, d.to) && Date.parse(h.at) >= from && Date.parse(h.at) <= to)) drop.add(d.id);
  }
  const listingDiffs = entries.filter((e) => e.source === "snapshot_diff" && (e.area === "listing" || e.area === "images") && e.raw?.feed !== "ads_settings");
  for (const n of entries) {
    if (n.raw?.feed !== "branded_content") continue;
    const asin = String(n.raw.asin ?? n.entityId ?? ""), t = Date.parse(n.at);
    const hit = listingDiffs.find((d) => d.accountId === n.accountId && String(d.raw?.asin ?? "") === asin && d.raw?.field === n.raw?.field
      && t <= Date.parse(d.at) + 3_600_000 && t >= (typeof d.raw?.prevAt === "string" ? Date.parse(d.raw.prevAt) : Date.parse(d.at) - 26 * 3_600_000));
    if (!hit) continue;
    drop.add(n.id);
    const cur = out.get(hit.id)!;
    out.set(hit.id, { ...cur, raw: { ...(cur.raw ?? {}), changedAt: n.at } });
  }
  return [...out.values()].filter((e) => !drop.has(e.id));
}

/** Everything, merged and newest first. */
export function mergeLog(all: LogEntry[], windowMs = MATCH_WINDOW_MS): LogRow[] {
  const entries = dedupeObserved(all);
  const observed = entries.filter(isObserved), claimed = entries.filter((e) => !isObserved(e));
  const m = matchEntries(observed, claimed, windowMs);
  const byClaim = new Map([...m].map(([o, c]) => [c, observed.find((x) => x.id === o)!]));
  const rows: LogRow[] = [];
  for (const c of claimed) {
    const o = byClaim.get(c.id);
    rows.push(o
      ? { ...c, entityId: c.entityId ?? o.entityId, campaign: c.campaign ?? o.campaign, campaignId: c.campaignId ?? o.campaignId, from: c.from ?? o.from, to: c.to ?? o.to, raw: { ...(o.raw ?? {}), ...(c.raw ?? {}) }, matchId: o.id, observedId: o.id, confirmed: true, outside: false }
      : { ...c, confirmed: false, outside: false });
  }
  for (const o of observed) if (!m.has(o.id)) rows.push({ ...o, confirmed: true, outside: !o.tool, observedId: o.id });
  return rows.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}

/** Deterministic id for a self-reported change (the same report sent twice is one entry). */
export const reportId = (accountId: string, at: string, area: string, entity: string, to?: string, tool?: string) => logId("r", accountId, at.slice(0, 16), area, normText(entity), to, tool);
