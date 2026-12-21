import { nth, upcoming, type Market, type SeasonEvent } from "../season";
import { productFor, words, type BaRow } from "./rank";
import { complianceIssues } from "../listing-compliance";

/**
 * Listing calendar (Dec 21, docs/LISTING-CALENDAR.md): once a month, and three weeks before each big season, Rocco
 * plans each top product's listing for what shoppers search this month, from the account's own Amazon data:
 *  - Search Query Performance (SQP): the searches that show the product, your share of their clicks and purchases,
 *    this month vs last month vs the same month last year.
 *  - Brand Analytics: popular searches that describe the product (lib/rules/rank.ts productFor), rising in rank.
 *  - The seller calendar (lib/season.ts): the next gifting or peak moment in the marketplace.
 * The plan only touches the seasonal layer: bullet order, one new bullet, backend search terms. The title's core words,
 * the main image and the price are locked (v1 never proposes a title change; keepsLocked guards any future one).
 * A+ modules and secondary images come as suggestions only. Pure; tested in lib/rules/listing-calendar.test.ts.
 */

// ---------------------------------------------------------------- SQP rows
/** One SQP row: one search, one of your ASINs, one week. */
export interface SqpWeek { search: string; asin: string; week: string; ai: number; ac: number; ap: number; ti: number; tc: number; tp: number; volume: number }

const num = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,%\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const str = (v: unknown) => String(v ?? "").trim();

/** Raw SQP export rows (PRO_PULLS.sqp columns) → typed weekly rows. Rows without a search or a week are dropped. */
export function parseSqp(rows: Record<string, unknown>[]): SqpWeek[] {
  const out: SqpWeek[] = [];
  for (const r of rows) {
    const search = str(r.search_query).toLowerCase().replace(/\s+/g, " "), week = str(r.date).slice(0, 10);
    if (!search || !week) continue;
    out.push({
      search, asin: str(r.child_asin).toUpperCase(), week,
      ai: num(r.child_asin_impression_count), ac: num(r.child_asin_click_count), ap: num(r.child_asin_purchase_count),
      ti: num(r.search_query_total_impression_count), tc: num(r.search_query_total_click_count), tp: num(r.search_query_total_purchase_count),
      volume: num(r.search_query_volume),
    });
  }
  return out;
}

const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const days = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY);
const share = (a: number, t: number) => (t > 0 ? Math.min(1, a / t) : 0);

/** Totals for one search over a set of weeks: your counts summed; the search's totals once per week. */
interface Agg { volume: number; ai: number; ac: number; ap: number; ti: number; tc: number; tp: number; weeks: number }
function aggregate(rows: SqpWeek[]): Map<string, Agg> {
  const perWeek = new Map<string, Map<string, { ai: number; ac: number; ap: number; ti: number; tc: number; tp: number; v: number }>>();
  for (const r of rows) {
    const w = perWeek.get(r.search) ?? new Map();
    const e = w.get(r.week) ?? { ai: 0, ac: 0, ap: 0, ti: 0, tc: 0, tp: 0, v: 0 };
    e.ai += r.ai; e.ac += r.ac; e.ap += r.ap;
    e.ti = Math.max(e.ti, r.ti); e.tc = Math.max(e.tc, r.tc); e.tp = Math.max(e.tp, r.tp); e.v = Math.max(e.v, r.volume);
    w.set(r.week, e); perWeek.set(r.search, w);
  }
  const out = new Map<string, Agg>();
  for (const [s, w] of perWeek) {
    const a: Agg = { volume: 0, ai: 0, ac: 0, ap: 0, ti: 0, tc: 0, tp: 0, weeks: w.size };
    for (const e of w.values()) { a.volume += e.v; a.ai += e.ai; a.ac += e.ac; a.ap += e.ap; a.ti += e.ti; a.tc += e.tc; a.tp += e.tp; }
    out.set(s, a);
  }
  return out;
}

/** Split SQP rows into this month (the 4 weeks up to the latest week) and last month (the 4 weeks before). */
export function windows(rows: SqpWeek[]): { now: SqpWeek[]; prev: SqpWeek[]; latest: string } {
  const latest = rows.reduce((m, r) => (r.week > m ? r.week : m), "");
  if (!latest) return { now: [], prev: [], latest: "" };
  return {
    latest,
    now: rows.filter((r) => { const d = days(latest, r.week); return d >= 0 && d < 28; }),
    prev: rows.filter((r) => { const d = days(latest, r.week); return d >= 28 && d < 56; }),
  };
}

// ---------------------------------------------------------------- the plan
export interface CalListing { sku: string; asin: string; title: string; bullets: string[]; keywords: string; brand?: string }

export interface SearchStat {
  search: string;
  /** Shoppers who searched it this month (sum of weekly volume). */
  volume: number;
  volumePrev?: number;
  volumeLastYear?: number;
  /** Your share of the search's clicks and purchases this month (0–1). */
  clickShare: number;
  buyShare: number;
  /** Volume vs last month (or vs the same month last year when that's the stronger signal), relative. */
  change?: number;
  rising: boolean;
  /** "sqp" = from your Search Query Performance; "ba" = a Brand Analytics search that describes the product;
   *  "tool" = a search another tool the seller connected in Claude handed over (rank tracker, keyword tool). */
  source: "sqp" | "ba" | "tool";
  /** For "tool": which tool it came from, as the seller's Claude named it. */
  tool?: string;
  /** Meaningful words of the search that your title, bullets and backend terms never use. */
  missing: string[];
}

/**
 * The seller's own moments (Dec 21, Praveen): a launch, a sale, a product's own season. Repeats every year on the
 * same date (MM-DD). `sku` empty = every product. `words` = what shoppers say around it (the seller's own words).
 */
export interface OwnEvent { id: string; name: string; date: string; sku?: string; words: string[] }
/** A search another connected tool handed to Rocco (via Claude), e.g. a rank tracker's slipping keyword. */
export interface ToolSearch { search: string; tool: string }

export interface SeasonMoment { id: string; name: string; kind: SeasonEvent["kind"] | "holiday" | "own"; start: string; daysToStart: number; words: string[]; /** Your searches this month or last year that already use these words. */ evidence: string[] }

export type ChangeKind = "bullet_order" | "new_bullet" | "backend_terms";
export interface PlanChange { kind: ChangeKind; why: string }

export interface ListingPlan {
  month: string; // YYYY-MM
  at: string;
  sku: string; asin: string;
  searches: SearchStat[];
  rising: SearchStat[];
  missingWords: string[];
  moment?: SeasonMoment;
  locked: { titleWords: string[]; mainImage: true; price: true };
  /** New order of the current bullets (indexes into listing.bullets). */
  bulletOrder: number[];
  /** Which position (after re-ordering) the new bullet replaces: the weakest bullet, never the first. */
  replaceAt?: number;
  /** What the new bullet is about: the season, or this month's searches the listing misses. */
  newBulletFocus?: "season" | "searches";
  /** Backend search terms built from the plan (under 240 bytes). The writer may add to it. */
  backend: string;
  changes: PlanChange[];
  /** Ideas Rocco doesn't change in v1: one A+ module, secondary images. */
  suggestions: string[];
  /** Which data the plan stood on. */
  data: { sqp: boolean; lastYear: boolean; ba: boolean; tools?: boolean; own?: boolean };
}

export const CAL = { top: 12, missingMax: 15, risePct: 0.2, minVolume: 30, horizonDays: 60, leadDays: 21, backendBytes: 240, minLeadDays: 5, relevantShare: 0.005 } as const;

/**
 * Words that are never worth adding to a listing even when shoppers type them: shopping words ("best sellers in
 * fitness" is a browse search, not a product word) and filler. Found on Habit Nest's December plan (Dec 21, 2026):
 * "seller", "stuff" and "xbx" had been proposed for the hidden search terms.
 */
const JUNK = new Set(["best", "seller", "sellers", "selling", "top", "rated", "cheap", "cheapest", "deal", "deals", "sale", "sales", "amazon", "prime", "stuff", "thing", "things", "near", "me", "buy", "shop", "store", "brand", "brands", "new", "item", "items", "product", "products", "discount", "free", "shipping"]);

/**
 * A search's missing words count only when the search is about this product: the product already gets clicks on it
 * (shoppers saw it and picked it), or at least half the search's words are already in the listing. Otherwise a word
 * like "xbx" (another program's name, 0 clicks) would go into the listing.
 */
export function relevantMissing(search: string, have: Set<string>, clickShare: number, buyShare: number): string[] {
  const w = words(search).filter((x) => !JUNK.has(x));
  if (!w.length) return [];
  const overlap = w.filter((x) => have.has(x)).length / w.length;
  if (clickShare < CAL.relevantShare && buyShare <= 0 && overlap < 0.5) return [];
  return uniq(w.filter((x) => !have.has(x)));
}

/** Words shoppers use around each season. Only used in copy when your own searches show them, or for gifting events. */
export const SEASON_WORDS: Record<string, string[]> = {
  newyear: ["new year", "resolution", "planner"], resolutions: ["new year", "resolution", "goals"], valentines: ["valentine", "gift for her", "gift for him"],
  mothering: ["mothers day", "gift for mum"], "mothers-ae": ["mothers day", "gift for mom"], mothers: ["mothers day", "gift for mom"],
  easter: ["easter", "easter basket"], vatertag: ["vatertag", "geschenk"], fathers: ["fathers day", "gift for dad"], "fathers-au": ["fathers day", "gift for dad"],
  bts: ["back to school", "college", "dorm"], halloween: ["halloween"], christmas: ["christmas", "gift", "stocking stuffer"],
  stpatricks: ["st patricks day", "irish"], memorial: ["memorial day"], july4: ["4th of july", "fourth of july", "patriotic"], labor: ["labor day"], thanksgiving: ["thanksgiving"],
  diwali: ["diwali", "gift"], ramadan: ["ramadan"], eid: ["eid", "gift"],
  primeday: [], pbdd: ["gift"], bfcm: ["gift", "christmas"], singles: ["gift"], boxing: [], eofy: [], whitefriday: ["gift"], "bf-jp": [], hatsuuri: [], gif: ["gift", "diwali"],
};

const bytes = (s: string) => new TextEncoder().encode(s).length;
/** Season event ids carry the date ("christmas-2026-12-25"); the words and the UI use the base id. */
export const baseId = (id: string) => id.replace(/-\d{4}-\d{2}-\d{2}$/, "");
const uniq = <T,>(xs: T[]) => [...new Set(xs)];

/**
 * US holidays shoppers buy around (Dec 21, Praveen: "us specific events"). Listing calendar only: they don't move ad
 * budgets (lib/season.ts runs those). Their words go into a listing only when your own searches show them.
 */
export function usHolidays(y: number): { id: string; name: string; kind: "holiday"; start: string }[] {
  const d = (x: Date) => ymd(x);
  return [
    { id: "stpatricks", name: "St. Patrick's Day", kind: "holiday", start: `${y}-03-17` },
    { id: "memorial", name: "Memorial Day", kind: "holiday", start: d(nth(y, 5, 1, -1)) },
    { id: "july4", name: "4th of July", kind: "holiday", start: `${y}-07-04` },
    { id: "labor", name: "Labor Day", kind: "holiday", start: d(nth(y, 9, 1, 1)) },
    { id: "thanksgiving", name: "Thanksgiving", kind: "holiday", start: d(nth(y, 11, 4, 4)) },
  ];
}

/** Amazon's and the marketplace's gifting/peak events (lib/season.ts), plus US holidays on amazon.com, in date order. */
function calendarEvents(market: Market, now: Date, horizon: number): { id: string; name: string; kind: SeasonEvent["kind"] | "holiday"; start: string }[] {
  const today = ymd(now), y = now.getUTCFullYear();
  const season = upcoming(market, now, horizon).filter((x) => x.kind === "gifting" || x.kind === "peak").map((e) => ({ id: e.id, name: e.name, kind: e.kind, start: e.start }));
  const us = market === "US" ? [...usHolidays(y), ...usHolidays(y + 1)] : [];
  // New Year resolutions (listing only; lib/season.ts keeps "New Year reset" for ad budgets): fitness, planners,
  // journals, diet and learning products sell on it in late December and January. Its words go in only with evidence.
  const ny = [y, y + 1].map((yr) => ({ id: "resolutions", name: "New Year resolutions", kind: "holiday" as const, start: `${yr}-01-01` }));
  return [...season, ...us, ...ny].filter((e) => { const k = days(e.start, today); return k >= 0 && k <= horizon; }).sort((a, b) => a.start.localeCompare(b.start));
}

/** The next gifting, peak or (US) holiday moment within the horizon (fees / returns / resets are other jobs). */
export function nextMoment(market: Market, now: Date, searches: string[] = []): SeasonMoment | undefined {
  const today = ymd(now);
  for (const e of calendarEvents(market, now, CAL.horizonDays)) {
    const d = days(e.start, today);
    // Under 5 days out it's too late: Amazon takes up to a day to show the change and gift buyers need delivery
    // time; after the day the bullet would be stale. Plan for the next moment instead (Dec 21: Christmas in 4 days).
    if (d < CAL.minLeadDays) continue;
    const id = baseId(e.id);
    const w = SEASON_WORDS[id] ?? [];
    const evidence = searches.filter((s) => w.some((x) => ` ${s} `.includes(` ${x} `) || s.includes(x))).slice(0, 5);
    // New Year resolutions matter only for products whose shoppers already search for it (fitness, planners).
    if (id === "resolutions" && !evidence.length) continue;
    return { id, name: e.name, kind: e.kind, start: e.start, daysToStart: d, words: w, evidence };
  }
  return undefined;
}

/** The next occurrence (this year or next) of the seller's own events for this product, within the horizon. */
export function ownMoment(own: OwnEvent[] | undefined, sku: string, now: Date): SeasonMoment | undefined {
  const today = ymd(now), y = now.getUTCFullYear();
  const out: SeasonMoment[] = [];
  for (const e of own ?? []) {
    if (e.sku && e.sku !== sku) continue;
    if (!/^\d{2}-\d{2}$/.test(e.date)) continue;
    for (const yr of [y, y + 1]) {
      const start = `${yr}-${e.date}`;
      const d = days(start, today);
      if (d >= 0 && d <= CAL.horizonDays) { out.push({ id: `own:${e.id}`, name: e.name, kind: "own", start, daysToStart: d, words: e.words, evidence: [] }); break; }
    }
  }
  return out.sort((a, b) => a.daysToStart - b.daysToStart)[0];
}

/**
 * The title words that stay: the brand, and every title word the product's best searches use (by purchases, then
 * clicks). Shoppers already find and buy the product with these words; changing them risks the ranking it has.
 */
export function lockedWords(l: CalListing, best: string[]): string[] {
  const title = new Set(words(l.title));
  const brand = words(l.brand ?? "");
  const fromSearches = best.flatMap((s) => words(s)).filter((w) => title.has(w));
  const own = brand.filter((w) => title.has(w));
  // A product with no search data: keep the brand and the first meaningful title words (what it is, usually).
  if (!fromSearches.length) return uniq([...own, ...[...title].slice(0, 3)]).slice(0, Math.max(3, own.length));
  return uniq([...own, ...fromSearches]);
}

/** A title may change only if every locked word is still in it. */
export function keepsLocked(title: string, locked: string[]): boolean {
  const t = new Set(words(title));
  return locked.every((w) => t.has(w));
}

/** Score each bullet by the searches it covers (weighted by volume, rising searches count double). */
function bulletScores(bullets: string[], stats: SearchStat[]): number[] {
  return bullets.map((b) => {
    const bw = new Set(words(b));
    return stats.reduce((t, s) => {
      const sw = words(s.search);
      const hit = sw.filter((w) => bw.has(w)).length / Math.max(1, sw.length);
      return t + hit * Math.max(1, s.volume) * (s.rising ? 2 : 1);
    }, 0);
  });
}

/** Backend terms: this month's missing words first (rising before steady), season words with evidence, then the old terms. */
export function backendFor(l: CalListing, missing: string[], seasonWords: string[]): string {
  const visible = new Set(words(`${l.title} ${l.bullets.join(" ")}`));
  const brand = new Set(words(l.brand ?? ""));
  const candidates = [...missing, ...seasonWords.flatMap((s) => s.split(" ")), ...l.keywords.toLowerCase().split(/[\s,;]+/)]
    .map((w) => w.toLowerCase().replace(/[^a-z0-9äöüßéèàçñ'-]/g, ""))
    .filter((w) => w.length >= 2 && !brand.has(w) && !visible.has(words(w)[0] ?? w) && !/^b0[a-z0-9]{8}$/i.test(w));
  let out = "";
  for (const w of uniq(candidates)) {
    const next = out ? `${out} ${w}` : w;
    if (bytes(next) > CAL.backendBytes) break;
    out = next;
  }
  return out;
}

export interface PlanInput {
  listing: CalListing;
  /** SQP weekly rows for this product (this month + last month; ≥ 8 weeks gives month vs month). */
  sqp: SqpWeek[];
  /** SQP weekly rows for the same weeks last year, when available. */
  sqpLastYear?: SqpWeek[];
  /** Brand Analytics rows (lib/rules/rank.ts baRows), any products: only searches that describe this one are used. */
  ba?: BaRow[];
  market: Market;
  now: Date;
  /** The seller's own events (launches, sales, a product's own season), added on the listing calendar page. */
  own?: OwnEvent[];
  /** Searches another tool connected in Claude handed over (a rank tracker's keywords): used next to SQP and BA. */
  tools?: ToolSearch[];
}

/** This month's plan for one product. Returns null when there's nothing to stand on (no SQP and no BA). */
export function planListing(p: PlanInput): ListingPlan | null {
  const { listing: l, now } = p;
  const mine = p.sqp.filter((r) => !r.asin || r.asin === l.asin.toUpperCase());
  const { now: cur, prev } = windows(mine);
  const ly = (p.sqpLastYear ?? []).filter((r) => !r.asin || r.asin === l.asin.toUpperCase());
  const aNow = aggregate(cur), aPrev = aggregate(prev), aLy = aggregate(ly);
  const have = new Set(words(`${l.title} ${l.bullets.join(" ")} ${l.keywords}`));

  const stats: SearchStat[] = [];
  for (const [search, a] of aNow) {
    const pv = aPrev.get(search)?.volume, lv = aLy.get(search)?.volume;
    const vsPrev = pv ? (a.volume - pv) / pv : undefined, vsLy = lv ? (a.volume - lv) / lv : undefined;
    const change = vsPrev ?? vsLy;
    const rising = a.volume >= CAL.minVolume && ((vsPrev ?? 0) >= CAL.risePct || (pv === undefined && aPrev.size > 0) || (vsLy ?? 0) >= CAL.risePct);
    const cs = share(a.ac, a.tc), bs = share(a.ap, a.tp);
    stats.push({ search, volume: a.volume, volumePrev: pv, volumeLastYear: lv, clickShare: cs, buyShare: bs, change, rising, source: "sqp", missing: relevantMissing(search, have, cs, bs) });
  }
  // Brand Analytics: searches that describe this product whose frequency rank improved ≥ 20% (lower rank = more searches).
  const baFit = (p.ba ?? []).filter((r) => productFor(r.term, [{ asin: l.asin, sku: l.sku, title: l.title, sales: 1 }]));
  const byTerm = new Map<string, BaRow[]>();
  for (const r of baFit) byTerm.set(r.term, [...(byTerm.get(r.term) ?? []), r]);
  for (const [term, rs] of byTerm) {
    if (stats.some((s) => s.search === term)) continue;
    const sorted = [...rs].sort((a, b) => a.date.localeCompare(b.date));
    const first = sorted[0].rank, last = sorted[sorted.length - 1].rank;
    const change = first > 0 && sorted.length > 1 ? (first - last) / first : undefined;
    stats.push({ search: term, volume: 0, clickShare: 0, buyShare: 0, change, rising: (change ?? 0) >= CAL.risePct, source: "ba", missing: [] });
  }
  // Searches from the seller's other tools (rank tracker, keyword tool via Claude): treated as rising, like a hint.
  for (const t of p.tools ?? []) {
    const search = t.search.toLowerCase().replace(/\s+/g, " ").trim();
    if (!search || stats.some((s) => s.search === search)) continue;
    stats.push({ search, volume: 0, clickShare: 0, buyShare: 0, rising: true, source: "tool", tool: t.tool.slice(0, 40), missing: uniq(words(search).filter((w) => !have.has(w) && !JUNK.has(w))) });
  }
  const own = ownMoment(p.own, l.sku, now);
  if (!stats.length && !own) return null;

  const weight = (s: SearchStat) => s.volume * (1 + s.clickShare * 5 + s.buyShare * 10) * (s.rising ? 1.5 : 1) + (s.source === "sqp" ? 0 : 1);
  const searches = [...stats].sort((a, b) => weight(b) - weight(a)).slice(0, CAL.top);
  const rising = searches.filter((s) => s.rising);
  const missingWords = uniq([...rising, ...searches].flatMap((s) => s.missing)).slice(0, CAL.missingMax);

  const best = [...stats].filter((s) => s.source === "sqp").sort((a, b) => b.buyShare * b.volume - a.buyShare * a.volume || b.clickShare * b.volume - a.clickShare * a.volume).slice(0, 3).map((s) => s.search);
  const locked = lockedWords(l, best);
  // The seller's own event wins when it comes first (they know their product); Amazon's calendar otherwise.
  const season = nextMoment(p.market, now, [...aNow.keys(), ...aLy.keys()]);
  const moment = own && (!season || own.daysToStart <= season.daysToStart) ? own : season;
  const seasonWords = moment && (moment.kind === "own" || moment.evidence.length || moment.kind === "gifting") ? moment.words : [];

  // Bullet order: the bullet covering this month's searches best goes first; ties keep the seller's order.
  const scores = bulletScores(l.bullets, searches);
  const bulletOrder = l.bullets.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || a - b);
  const reordered = bulletOrder.some((x, i) => x !== i);
  // The new bullet replaces the weakest one (never the first, never with fewer than 3 bullets).
  const focus: ListingPlan["newBulletFocus"] = moment && seasonWords.length ? "season" : missingWords.length ? "searches" : undefined;
  const replaceAt = focus && l.bullets.length >= 3 ? l.bullets.length - 1 : focus && l.bullets.length < 5 ? l.bullets.length : undefined;
  const backend = backendFor(l, missingWords, seasonWords);

  const changes: PlanChange[] = [];
  if (reordered && searches[0]) {
    const lead = l.bullets[bulletOrder[0]].split(/[:.\u2013\u2014-]/)[0].trim().slice(0, 48);
    changes.push({ kind: "bullet_order", why: bulletOrder[0] !== 0
      ? `Puts "${lead}" first: it matches more of this month's top searches (led by "${searches[0].search}") than your current first bullet.`
      : `Keeps "${lead}" first and moves the bullets that match this month's top searches (led by "${searches[0].search}") up.` });
  }
  if (focus === "season" && moment) changes.push({ kind: "new_bullet", why: `${moment.name} starts in ${moment.daysToStart} days${moment.evidence.length ? `; your shoppers already search "${moment.evidence[0]}"` : ""}. One bullet speaks to it; your weakest bullet makes room.` });
  else if (focus === "searches") changes.push({ kind: "new_bullet", why: `Your listing never says ${missingWords.slice(0, 3).map((w) => `"${w}"`).join(", ")}, and shoppers searched ${missingWords.length > 1 ? "them" : "it"} this month. One bullet covers ${missingWords.length > 1 ? "them" : "it"}; your weakest bullet makes room.` });
  if (backend && backend !== l.keywords.trim().toLowerCase()) changes.push({ kind: "backend_terms", why: missingWords.length ? `Adds ${missingWords.slice(0, 4).join(", ")} to the hidden search terms (shoppers' words your listing doesn't use).` : "Refreshes the hidden search terms for this month." });

  const suggestions: string[] = [];
  // A bullet Rocco keeps that Amazon may remove ("#1 fitness journal", a disease claim): say so first.
  for (const [i, b] of l.bullets.entries()) {
    const issue = complianceIssues(b)[0];
    if (issue) { suggestions.push(`Bullet ${i + 1} says "${issue.match}". ${issue.why}`); break; }
  }
  if (moment && moment.kind === "gifting") suggestions.push(`Add a ${moment.name} lifestyle image as a secondary image (keep your main image).`);
  if (moment) suggestions.push(`One A+ module for ${moment.name}: who it's a gift for and what's in the box.`);
  if (rising[0]) suggestions.push(`One A+ module that answers "${rising[0].search}" directly.`);

  return {
    month: ymd(now).slice(0, 7), at: now.toISOString(), sku: l.sku, asin: l.asin,
    searches, rising, missingWords, moment, locked: { titleWords: locked, mainImage: true, price: true },
    bulletOrder, replaceAt: changes.some((c) => c.kind === "new_bullet") ? replaceAt : undefined, newBulletFocus: changes.some((c) => c.kind === "new_bullet") ? focus : undefined,
    backend, changes, suggestions: suggestions.slice(0, 3),
    data: { sqp: aNow.size > 0, lastYear: aLy.size > 0, ba: byTerm.size > 0, tools: stats.some((s) => s.source === "tool"), own: moment?.kind === "own" },
  };
}

/** This month's listing text: bullets re-ordered, the new bullet in place, backend terms merged (plan first). */
export function applyPlan(l: CalListing, plan: ListingPlan, written?: { bullet?: string; searchTerms?: string }): { bullets: string[]; keywords: string; newBullet?: number } {
  let bullets = plan.bulletOrder.map((i) => l.bullets[i]).filter((b) => b !== undefined);
  let newBullet: number | undefined;
  if (written?.bullet && plan.replaceAt !== undefined) {
    newBullet = Math.min(plan.replaceAt, bullets.length);
    bullets = [...bullets.slice(0, newBullet), written.bullet, ...bullets.slice(newBullet + 1)].slice(0, 5);
  }
  const visible = new Set(words(`${l.title} ${bullets.join(" ")}`));
  let keywords = plan.backend;
  for (const w of uniq((written?.searchTerms ?? "").toLowerCase().split(/\s+/).filter(Boolean))) {
    if (keywords.split(" ").includes(w) || visible.has(words(w)[0] ?? w)) continue;
    const next = keywords ? `${keywords} ${w}` : w;
    if (bytes(next) > CAL.backendBytes) break;
    keywords = next;
  }
  return { bullets, keywords, ...(newBullet !== undefined ? { newBullet } : {}) };
}

// ---------------------------------------------------------------- the diff
export interface DiffToken { text: string; kind: "same" | "add" | "del"; locked?: boolean }

/** Word diff between the live text and this month's (LCS on words), locked words marked. */
export function wordDiff(before: string, after: string, locked: string[] = []): DiffToken[] {
  const a = before.split(/\s+/).filter(Boolean), b = after.split(/\s+/).filter(Boolean);
  const key = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = key(a[i]) === key(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const lock = new Set(locked);
  const isLocked = (w: string) => { const k = words(w)[0]; return !!k && lock.has(k); };
  const out: DiffToken[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (key(a[i]) === key(b[j])) { out.push({ text: b[j], kind: "same", ...(isLocked(b[j]) ? { locked: true } : {}) }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) out.push({ text: a[i++], kind: "del" });
    else out.push({ text: b[j++], kind: "add" });
  }
  while (i < a.length) out.push({ text: a[i++], kind: "del" });
  while (j < b.length) out.push({ text: b[j++], kind: "add" });
  return out;
}

// ---------------------------------------------------------------- did it help?
export type Verdict = "better" | "same" | "worse" | "not_enough_data";
export interface ListingResult { verdict: Verdict; days: 14 | 28; before: { clickShare: number; buyShare: number; clicks: number }; after: { clickShare: number; buyShare: number; clicks: number }; line: string }

/**
 * Did this month's change help? Your share of clicks and purchases on the product's searches: the 28 days before the
 * change vs the 14 (or 28, when that much has passed) days after. Same searches on both sides, so a busier month
 * doesn't look like a win. Worse = purchase share down ≥ 15% relative and ≥ half a point → Rocco suggests Undo.
 */
export function listingResult(rows: SqpWeek[], changedAt: string, now: Date, asin?: string): ListingResult {
  const day = changedAt.slice(0, 10);
  const mine = asin ? rows.filter((r) => !r.asin || r.asin === asin.toUpperCase()) : rows;
  const elapsed = days(ymd(now), day);
  const span: 14 | 28 = elapsed >= 28 ? 28 : 14;
  const before = mine.filter((r) => { const d = days(day, r.week); return d > 0 && d <= 28; });
  const after = mine.filter((r) => { const d = days(r.week, day); return d >= 0 && d < span; });
  const searches = new Set(before.map((r) => r.search));
  const sum = (rs: SqpWeek[]) => {
    const agg = aggregate(rs.filter((r) => searches.has(r.search)));
    let ac = 0, tc = 0, ap = 0, tp = 0;
    for (const a of agg.values()) { ac += a.ac; tc += a.tc; ap += a.ap; tp += a.tp; }
    return { clickShare: share(ac, tc), buyShare: share(ap, tp), clicks: ac };
  };
  const b = sum(before), a = sum(after);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  if (elapsed < 14 || b.clicks + a.clicks < 20 || !before.length || !after.length) return { verdict: "not_enough_data", days: span, before: b, after: a, line: elapsed < 14 ? `Checking after 14 days (${Math.max(0, 14 - elapsed)} to go).` : "Not enough clicks yet to judge." };
  const base = b.buyShare || b.clickShare, now2 = b.buyShare ? a.buyShare : a.clickShare;
  const rel = base > 0 ? (now2 - base) / base : now2 > 0 ? 1 : 0, abs = Math.abs(now2 - base);
  const verdict: Verdict = rel <= -0.15 && abs >= 0.005 ? "worse" : rel >= 0.15 && abs >= 0.005 ? "better" : "same";
  const what = b.buyShare ? "purchase share" : "click share";
  const line = `Your ${what} on these searches: ${pct(base)} before → ${pct(now2)} in the ${span} days after.${verdict === "worse" ? " Worse: Rocco suggests putting the old text back." : verdict === "better" ? " It helped." : " About the same."}`;
  return { verdict, days: span, before: b, after: a, line };
}

/** Months for the 12-month strip: each month with the marketplace's gifting and peak events. */
export function yearStrip(market: Market, now: Date, own: OwnEvent[] = []): { month: string; label: string; events: { id: string; name: string; kind: SeasonEvent["kind"] | "holiday" | "own"; start: string; sku?: string }[] }[] {
  const y = now.getUTCFullYear(), today = ymd(now);
  const mine = own.flatMap((e) => [y, y + 1].map((yr) => ({ id: `own:${e.id}`, name: e.name, kind: "own" as const, start: `${yr}-${e.date}`, sku: e.sku }))).filter((e) => { const k = days(e.start, today); return k >= 0 && k <= 370; });
  const evs = [...calendarEvents(market, now, 370), ...mine].sort((a, b) => a.start.localeCompare(b.start));
  const out = [];
  for (let k = 0; k < 12; k++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1));
    const month = ymd(d).slice(0, 7);
    out.push({ month, label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }), events: evs.filter((e) => e.start.slice(0, 7) === month).map((e) => ({ id: baseId(e.id), name: e.name, kind: e.kind, start: e.start, ...("sku" in e && e.sku ? { sku: e.sku } : {}) })) });
  }
  return out;
}

/**
 * Is a new plan due for this product? A new month, or a gifting/peak moment that starts within 21 days and the plan
 * was made before that window opened.
 */
export function planDue(last: { month: string; at: string } | undefined, market: Market, now: Date, own?: { events?: OwnEvent[]; sku: string }): boolean {
  if (!last) return true;
  if (last.month !== ymd(now).slice(0, 7)) return true;
  const season = nextMoment(market, now);
  const mine = own ? ownMoment(own.events, own.sku, now) : undefined;
  const m = mine && (!season || mine.daysToStart <= season.daysToStart) ? mine : season;
  if (!m || m.daysToStart > CAL.leadDays) return false;
  const windowOpens = Date.parse(`${m.start}T00:00:00Z`) - CAL.leadDays * DAY;
  return Date.parse(last.at) < windowOpens;
}

/** Most own events per account, and the limits on each field. */
export const OWN = { max: 24, name: 60, words: 6, word: 40 } as const;
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Clean one event the seller typed: a name, a month and day (repeats every year), one product or all, and up to six
 * words shoppers use around it. Returns an error line instead when it can't be used.
 */
export function cleanOwnEvent(input: { name?: unknown; month?: unknown; day?: unknown; sku?: unknown; words?: unknown }, skus: string[], id: string): OwnEvent | { error: string } {
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim().slice(0, OWN.name);
  if (!name) return { error: "Give the event a name." };
  const m = Math.trunc(Number(input.month)), d = Math.trunc(Number(input.day));
  if (!(m >= 1 && m <= 12) || !(d >= 1 && d <= DAYS_IN[m - 1])) return { error: "Pick a real month and day." };
  const sku = String(input.sku ?? "").trim();
  if (sku && !skus.includes(sku)) return { error: "That product isn't on this account." };
  const raw = Array.isArray(input.words) ? input.words.map(String) : String(input.words ?? "").split(",");
  const ws = uniq(raw.map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, OWN.word)).filter(Boolean)).slice(0, OWN.words);
  return { id, name, date: `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, ...(sku ? { sku } : {}), words: ws.length ? ws : uniq(words(name)).slice(0, 3) };
}
