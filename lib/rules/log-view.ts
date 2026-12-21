import type { Daily } from "../daily";
import type { LogRow } from "./log-merge";
import { areaLabel, isArea, type LogArea, type LogResult } from "./log-types";

/**
 * Rocco Logs, the view (pure): who-made-it labels, filters, sorts, groups, the account read after each change, alerts,
 * the agency summary, and the CSV / Markdown downloads. One set of rules for the page, the connector and the exports.
 */
export interface AccountLite { id: string; name: string; country: string }

/** Who made it, in one short label. */
export function toolLabel(r: Pick<LogRow, "source" | "tool" | "outside">): string {
  if (r.source === "rocco") return r.tool ?? "Rocco";
  if (r.source === "reported") return r.tool ? `${r.tool} (reported)` : "Reported in Claude";
  if (r.tool) return r.tool;
  return "Outside Rocco · tool unknown";
}
/** Short key used for the tool filter and the counts. */
export const toolKey = (r: Pick<LogRow, "source" | "tool" | "outside">) => (r.source === "rocco" ? "Rocco" : r.tool ? r.tool : r.source === "reported" ? "Reported" : "Outside Rocco");

export const SOURCE_LABEL: Record<string, string> = { rocco: "Rocco", reported: "Reported by another tool", outside: "Outside Rocco", amazon_history: "Amazon's ads history", snapshot_diff: "Listing snapshot" };

// ---------- size of a change ----------
const num = (s?: string) => { const n = Number(String(s ?? "").replace(/[$£€¥₹,%\s]/g, "")); return s != null && s !== "" && Number.isFinite(n) ? n : null; };
/** New value ÷ old value for numbers (bids, budgets, prices), else null. */
export function ratioOf(r: Pick<LogRow, "from" | "to">): number | null {
  const a = num(r.from), b = num(r.to);
  return a != null && b != null && a > 0 ? b / a : null;
}
/** How big the change is, for sorting: doubling or halving = 1, title rewrite = 1, on/off = 0.8. */
export function sizeOf(r: Pick<LogRow, "from" | "to" | "area" | "raw">): number {
  const x = ratioOf(r);
  if (x != null && x > 0) return Math.abs(Math.log2(x));
  if (r.area === "listing") return r.raw?.field === "title" ? 1 : 0.6;
  if (r.area === "state") return 0.8;
  if (r.area === "campaign" || r.area === "negative" || r.area === "target") return 0.5;
  return 0.2;
}
/** Big change: budget +100% or more, a bid doubled or halved, a price moved 20%+, a title rewritten. */
export function isBig(r: Pick<LogRow, "from" | "to" | "area" | "raw">): boolean {
  const x = ratioOf(r);
  if (r.area === "budget") return x != null && x >= 2;
  if (r.area === "bid") return x != null && (x >= 2 || x <= 0.5);
  if (r.area === "price") return x != null && Math.abs(x - 1) >= 0.2;
  if (r.area === "listing") return r.raw?.field === "title";
  return false;
}

// ---------- time ----------
const TZ: Record<string, string> = { US: "America/Los_Angeles", CA: "America/Los_Angeles", MX: "America/Los_Angeles", BR: "America/Sao_Paulo", UK: "Europe/London", GB: "Europe/London", IE: "Europe/London", DE: "Europe/Berlin", FR: "Europe/Paris", IT: "Europe/Rome", ES: "Europe/Madrid", NL: "Europe/Amsterdam", SE: "Europe/Stockholm", PL: "Europe/Warsaw", BE: "Europe/Brussels", TR: "Europe/Istanbul", AE: "Asia/Dubai", SA: "Asia/Riyadh", IN: "Asia/Kolkata", JP: "Asia/Tokyo", AU: "Australia/Sydney", SG: "Asia/Singapore" };
/** The marketplace's time zone (Amazon reports in it). Unknown → UTC. */
export const tzOf = (country?: string) => TZ[(country ?? "").toUpperCase()] ?? "UTC";
export function localHour(iso: string, country?: string): number {
  const h = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: tzOf(country) }).format(new Date(iso));
  return Number(h) % 24;
}
/** Made between midnight and 6 am in the marketplace's time zone. Snapshot diffs have no real time: never "night". */
export const atNight = (r: Pick<LogRow, "at" | "source">, country?: string) => r.source !== "snapshot_diff" && localHour(r.at, country) < 6;
export const localDay = (iso: string, country?: string) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: tzOf(country) }).format(new Date(iso));

// ---------- the account after a change ----------
export interface Impact { days: number; salesBefore: number; salesAfter: number; salesPct: number | null; acosBefore: number | null; acosAfter: number | null }
const DAY = 86_400_000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
/**
 * The whole account's sales and ACoS for the `days` after the change vs the `days` before (change day left out).
 * Only when both windows are complete in the daily numbers. It's the account, not this one change: many things move it.
 */
export function impactOf(at: string, daily: Daily | undefined, days = 7): Impact | null {
  if (!daily) return null;
  const t = Date.parse(at.slice(0, 10));
  const sum = (from: number, to: number) => {
    let s = 0, as = 0, asa = 0, n = 0;
    for (let d = from; d <= to; d += DAY) { const v = daily[ymd(d)]; if (!v) continue; n++; s += v.s ?? 0; as += v.as ?? 0; asa += v.asa ?? 0; }
    return { n, s, acos: asa > 0 ? as / asa : null };
  };
  const before = sum(t - days * DAY, t - DAY), after = sum(t + DAY, t + days * DAY);
  if (before.n < days || after.n < days) return null;
  return { days, salesBefore: before.s, salesAfter: after.s, salesPct: before.s > 0 ? (after.s - before.s) / before.s : null, acosBefore: before.acos, acosAfter: after.acos };
}
/** The account got clearly worse after: sales down 15%+ and ACoS up 5+ points. */
export const hurt = (i: Impact | null) => !!i && i.salesPct != null && i.salesPct <= -0.15 && i.acosBefore != null && i.acosAfter != null && i.acosAfter - i.acosBefore >= 0.05;
/** Signed size of what happened after, for "biggest impact" sorting: sales change, with ACoS moves counted in. */
export const impactScore = (i: Impact | null) => (!i ? 0 : Math.abs(i.salesPct ?? 0) + (i.acosBefore != null && i.acosAfter != null ? Math.abs(i.acosAfter - i.acosBefore) : 0));
const pct = (x: number) => `${x > 0 ? "+" : ""}${Math.round(x * 100)}%`;
export function impactText(i: Impact | null): string {
  if (!i) return "";
  const s = i.salesPct != null ? `sales ${pct(i.salesPct)}` : "no sales before";
  const a = i.acosBefore != null && i.acosAfter != null ? `, ACoS ${Math.round(i.acosBefore * 100)}% → ${Math.round(i.acosAfter * 100)}%` : "";
  return `Account ${i.days} days after vs before: ${s}${a}`;
}

// ---------- filters, sorts, groups ----------
export interface LogFilter {
  account?: string; market?: string; area?: LogArea | ""; source?: "rocco" | "reported" | "outside" | "amazon_history" | "snapshot_diff" | "";
  tool?: string; who?: string; result?: LogResult | ""; from?: string; to?: string; night?: boolean; big?: boolean; q?: string;
}
export type LogSort = "new" | "old" | "big" | "impact" | "busy";
export type LogGroup = "none" | "account" | "campaign" | "day" | "tool";
export const SORTS: { k: LogSort; label: string }[] = [{ k: "new", label: "Newest" }, { k: "old", label: "Oldest" }, { k: "big", label: "Biggest change" }, { k: "impact", label: "Biggest impact" }, { k: "busy", label: "Most changes per campaign" }];
export const GROUPS: { k: LogGroup; label: string }[] = [{ k: "none", label: "No grouping" }, { k: "account", label: "Account" }, { k: "campaign", label: "Campaign" }, { k: "day", label: "Day" }, { k: "tool", label: "Tool" }];

/** Clean what came in a URL or a tool call. */
export function cleanFilter(x: Record<string, unknown>): LogFilter {
  const s = (v: unknown, n = 80) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) ? s(v) : "");
  const src = s(x.source);
  const res = s(x.result);
  return {
    account: s(x.account, 64) || undefined, market: s(x.market, 4).toUpperCase() || undefined,
    area: isArea(x.area) ? x.area : undefined,
    source: (["rocco", "reported", "outside", "amazon_history", "snapshot_diff"] as const).find((k) => k === src),
    tool: s(x.tool) || undefined, who: s(x.who) || undefined,
    result: (["worked", "no_effect", "worse", "not_enough_data", "measuring", "reverted"] as const).find((k) => k === res),
    from: date(x.from) || undefined, to: date(x.to) || undefined,
    night: x.night === true || x.night === "1" || x.night === "true", big: x.big === true || x.big === "1" || x.big === "true",
    q: s(x.q).toLowerCase() || undefined,
  };
}

export function filterRows(rows: LogRow[], f: LogFilter, accounts: AccountLite[]): LogRow[] {
  const country = (id: string) => accounts.find((a) => a.id === id)?.country;
  return rows.filter((r) => {
    if (f.account && r.accountId !== f.account) return false;
    if (f.market && (country(r.accountId) ?? "").toUpperCase() !== f.market) return false;
    if (f.area && r.area !== f.area) return false;
    if (f.source === "outside" ? !r.outside : f.source && r.source !== f.source) return false;
    if (f.tool && toolKey(r).toLowerCase() !== f.tool.toLowerCase()) return false;
    if (f.who && !(r.who ?? "").toLowerCase().includes(f.who.toLowerCase())) return false;
    if (f.result && r.result !== f.result) return false;
    const day = r.at.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (f.night && !atNight(r, country(r.accountId))) return false;
    if (f.big && !isBig(r)) return false;
    if (f.q && !`${r.entity} ${r.entityId ?? ""} ${r.campaign ?? ""} ${r.from ?? ""} ${r.to ?? ""} ${r.who ?? ""} ${r.why ?? ""} ${r.tool ?? ""} ${r.raw?.asin ?? ""} ${r.raw?.code ?? ""}`.toLowerCase().includes(f.q)) return false;
    return true;
  });
}

export function sortRows(rows: LogRow[], sort: LogSort, daily: (accountId: string) => Daily | undefined = () => undefined): LogRow[] {
  const list = [...rows];
  if (sort === "old") return list.sort((a, b) => a.at.localeCompare(b.at));
  if (sort === "big") return list.sort((a, b) => sizeOf(b) - sizeOf(a) || b.at.localeCompare(a.at));
  if (sort === "impact") {
    const sc = new Map(list.map((r) => [r.id, impactScore(impactOf(r.at, daily(r.accountId)))]));
    return list.sort((a, b) => sc.get(b.id)! - sc.get(a.id)! || b.at.localeCompare(a.at));
  }
  if (sort === "busy") {
    const key = (r: LogRow) => `${r.accountId}|${r.campaign ?? r.entity}`;
    const n = new Map<string, number>();
    for (const r of list) n.set(key(r), (n.get(key(r)) ?? 0) + 1);
    return list.sort((a, b) => n.get(key(b))! - n.get(key(a))! || key(a).localeCompare(key(b)) || b.at.localeCompare(a.at));
  }
  return list.sort((a, b) => b.at.localeCompare(a.at));
}

export function groupRows(rows: LogRow[], g: LogGroup, accounts: AccountLite[]): { key: string; label: string; rows: LogRow[] }[] {
  if (g === "none") return [{ key: "all", label: "", rows }];
  const acc = (id: string) => accounts.find((a) => a.id === id);
  const keyOf = (r: LogRow) => g === "account" ? r.accountId : g === "campaign" ? (r.campaign ?? (r.area === "listing" || r.area === "price" ? `${r.entityId ?? r.entity} (listing)` : "No campaign")) : g === "day" ? localDay(r.at, acc(r.accountId)?.country) : toolLabel(r);
  const m = new Map<string, LogRow[]>();
  for (const r of rows) { const k = keyOf(r); if (!m.has(k)) m.set(k, []); m.get(k)!.push(r); }
  return [...m].map(([key, list]) => ({ key, label: g === "account" ? (acc(key)?.name ?? key) : key, rows: list }));
}

// ---------- alerts ----------
export interface LogAlert { rowId: string; accountId: string; at: string; kind: "night" | "budget" | "bid" | "title" | "price"; text: string }
/** Changes to look at: big budget or bid jumps, a title rewritten outside Rocco, price swings, money changes at night. */
export function alertsOf(rows: LogRow[], accounts: AccountLite[], o: { now?: Date; days?: number } = {}): LogAlert[] {
  const now = (o.now ?? new Date()).getTime(), since = now - (o.days ?? 7) * DAY;
  const out: LogAlert[] = [];
  const country = (id: string) => accounts.find((a) => a.id === id)?.country;
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const by = (r: LogRow) => (r.outside ? "tool unknown" : toolLabel(r));
  for (const r of rows) {
    if (Date.parse(r.at) < since) continue;
    const x = ratioOf(r);
    const where = r.campaign ? `“${r.campaign}”` : `“${r.entity}”`;
    const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: tzOf(country(r.accountId)) }).format(new Date(r.at));
    const night = atNight(r, country(r.accountId)) && ["bid", "budget", "state", "price"].includes(r.area);
    if (r.area === "budget" && x != null && x >= 2) out.push({ rowId: r.id, accountId: r.accountId, at: r.at, kind: "budget", text: `${name(r.accountId)}: budget on ${where} raised ${Math.round((x - 1) * 100)}% (${r.from} → ${r.to})${night ? ` at ${time}` : ""}, ${by(r)}.` });
    else if (r.area === "bid" && x != null && x >= 2) out.push({ rowId: r.id, accountId: r.accountId, at: r.at, kind: "bid", text: `${name(r.accountId)}: bid on ${where} more than doubled (${r.from} → ${r.to})${night ? ` at ${time}` : ""}, ${by(r)}.` });
    else if (r.area === "price" && x != null && Math.abs(x - 1) >= 0.2 && r.source !== "rocco") out.push({ rowId: r.id, accountId: r.accountId, at: r.at, kind: "price", text: `${name(r.accountId)}: price of ${r.entityId ?? r.entity} moved ${Math.round((x - 1) * 100)}% (${r.from} → ${r.to}), ${by(r)}.` });
    else if (r.area === "listing" && r.raw?.field === "title" && r.source !== "rocco") out.push({ rowId: r.id, accountId: r.accountId, at: r.at, kind: "title", text: `${name(r.accountId)}: the title of ${r.entityId ?? r.entity} was changed outside Rocco, by ${by(r)}.` });
    else if (night && r.source !== "rocco") out.push({ rowId: r.id, accountId: r.accountId, at: r.at, kind: "night", text: `${name(r.accountId)}: ${areaLabel(r.area).toLowerCase()} change on ${where} at ${time}${r.from || r.to ? ` (${r.from ?? "–"} → ${r.to ?? "–"})` : ""}, ${by(r)}.` });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// ---------- the agency summary ----------
export interface AccountSummary { accountId: string; name: string; country: string; total: number; byTool: Record<string, number>; outside: number; rocco: number; reported: number; hurt: number; alerts: number; last?: string }
export function summarize(rows: LogRow[], accounts: AccountLite[], o: { now?: Date; days?: number; daily?: (id: string) => Daily | undefined } = {}): { from: string; days: number; accounts: AccountSummary[]; alerts: LogAlert[] } {
  const now = o.now ?? new Date(), days = o.days ?? 7;
  const since = new Date(now.getTime() - days * DAY).toISOString();
  const recent = rows.filter((r) => r.at >= since);
  const alerts = alertsOf(recent, accounts, { now, days });
  const list = accounts.map((a) => {
    const mine = recent.filter((r) => r.accountId === a.id);
    const byTool: Record<string, number> = {};
    for (const r of mine) byTool[toolKey(r)] = (byTool[toolKey(r)] ?? 0) + 1;
    return {
      accountId: a.id, name: a.name, country: a.country, total: mine.length, byTool,
      outside: mine.filter((r) => r.outside).length, rocco: mine.filter((r) => r.source === "rocco").length, reported: mine.filter((r) => r.source === "reported").length,
      hurt: mine.filter((r) => r.result === "worse" || (r.source !== "rocco" && hurt(impactOf(r.at, o.daily?.(a.id))))).length,
      alerts: alerts.filter((x) => x.accountId === a.id).length, last: mine[0]?.at,
    };
  });
  return { from: since.slice(0, 10), days, accounts: list.sort((x, y) => y.alerts - x.alerts || y.outside - x.outside || y.total - x.total), alerts };
}

// ---------- downloads ----------
const RESULT_LABEL: Record<LogResult, string> = { worked: "worked", no_effect: "no effect", worse: "worse", not_enough_data: "more data needed", measuring: "being checked", reverted: "undone" };
export const resultLabel = (r?: LogResult) => (r ? RESULT_LABEL[r] : "");
export const LOG_FIELDS = ["at", "account", "marketplace", "area", "entity", "entity_id", "campaign", "from", "to", "source", "tool", "who", "why", "result", "seen_in_amazon_data", "seen_from"] as const;

/** One flat record per change: the same simple fields in the CSV, the JSON and the connector. */
export function flat(r: LogRow, accounts: AccountLite[]): Record<(typeof LOG_FIELDS)[number], string> {
  const a = accounts.find((x) => x.id === r.accountId);
  return {
    at: r.at, account: a?.name ?? r.accountId, marketplace: a?.country ?? "", area: areaLabel(r.area), entity: r.entity, entity_id: r.entityId ?? "",
    campaign: r.campaign ?? "", from: r.from ?? "", to: r.to ?? "", source: r.outside ? "outside" : r.source, tool: toolLabel(r), who: r.who ?? "", why: r.why ?? "",
    result: resultLabel(r.result), seen_in_amazon_data: r.confirmed ? "yes" : "no",
    // Ads settings and A+ are checked, not streamed: the change happened between seen_from and at.
    seen_from: typeof r.raw?.seenFrom === "string" ? r.raw.seenFrom : "",
  };
}
const csvCell = (v: string) => { const x = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
export function toCsv(rows: LogRow[], accounts: AccountLite[]): string {
  return [LOG_FIELDS.join(","), ...rows.map((r) => { const f = flat(r, accounts); return LOG_FIELDS.map((k) => csvCell(f[k])).join(","); })].join("\n");
}
const mdEsc = (s: string) => s.replace(/[|\n\r]/g, " ").replace(/\s+/g, " ").trim();
/** A clean Markdown digest any AI can read in one go: grouped by day, one line per change. */
export function toMarkdown(rows: LogRow[], accounts: AccountLite[], o: { title?: string; now?: Date } = {}): string {
  const L = [`# ${o.title ?? "Rocco change log"}`, "", `_${rows.length} change${rows.length === 1 ? "" : "s"}, newest first. Generated ${(o.now ?? new Date()).toISOString().slice(0, 16).replace("T", " ")} UTC. Sources: Rocco's own changes, changes other tools reported, Amazon's ads change history (Sponsored Products and Brands), and a daily listing snapshot._`, ""];
  let day = "";
  for (const r of rows) {
    const f = flat(r, accounts);
    if (r.at.slice(0, 10) !== day) { day = r.at.slice(0, 10); L.push(`## ${day}`, ""); }
    const move = f.from || f.to ? `: ${mdEsc(f.from || "–")} → ${mdEsc(f.to || "–")}` : "";
    L.push(`- ${r.at.slice(11, 16)} UTC · ${mdEsc(f.account)} · ${f.area} · ${mdEsc(f.entity)}${f.campaign ? ` in “${mdEsc(f.campaign)}”` : ""}${move} · by ${mdEsc(f.tool)}${f.who ? ` (${mdEsc(f.who)})` : ""}${f.why ? ` · why: ${mdEsc(f.why)}` : ""}${f.result ? ` · result: ${f.result}` : ""}`);
  }
  return L.join("\n") + "\n";
}
