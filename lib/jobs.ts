import type { Proposal } from "./rules/types";
import type { ManagerView, Snapshot } from "./store/types";
import { capLine } from "./amazon/caps";
import { targetLabel } from "./rules/pro";

/**
 * Today's work, the way an Amazon manager actually works: a few jobs, not 20 cards of single bid tweaks.
 *   Block wasteful searches · Lower bids that overspend · Raise bids on winners · New exact campaign from winners ·
 *   Raise budgets on winners · Cut budgets on losers · Placements · Low-stock ads · Structure,
 * plus Seller Central jobs from the latest reports (restock, listings not selling, Buy Box).
 * Each job is approved once (all its changes, or the ones left ticked). Claude's picks decide the order and the
 * "why now" line; without them, risks first, then money.
 */
/** Pro tactics (lib/rules/pro.ts, Dec 8): auto_groups (A), organic (O), sqp_push (Q), sb_bids (V), defense (E), best_child (Y).
 *  Keywords to rank for (lib/rules/rank.ts, Dec 13): rank (R = Brand Analytics, K = Amazon suggested). */
export type JobKind = "negatives" | "bids_down" | "bids_up" | "new_campaign" | "budget_up" | "budget_down" | "placement" | "pacing" | "daypart" | "stock_ads" | "structure" | "auto_groups" | "organic" | "sqp_push" | "sb_bids" | "defense" | "rank" | "best_child" | "restock" | "listings" | "buybox" | "coupon" | "brand_promo";
export type JobMode = "auto" | "create" | "manual";

/** why: the rule's own reason in plain words (the numbers it used), shown under the item. */
export interface JobItem { code: string; label: string; detail: string; value: number; picked?: boolean; sku?: string; qty?: number; tag?: "new" | "repeat" | "follow-up"; why?: string }
export interface Job {
  id: string;
  kind: JobKind;
  icon: string;
  title: string;
  summary: string;
  value: number;
  mode: JobMode;
  /** Approvable codes (empty for Seller Central jobs that are steps only). */
  codes: string[];
  items: JobItem[];
  /** code → what it meant when the page was drawn (lib/manager basisKey); approve refuses a code that changed. */
  keys?: Record<string, string>;
  why?: string;
  steps?: string;
  /** Manual jobs: why Rocco can't do this one for you (shown on the card). */
  manualWhy?: string;
  /** Every job says why (the data behind it), the expected effect, and the cap applied (Build 2). */
  explain?: JobExplain;
  /** Which section of Today's work it sits in (Praveen, Dec 8: every bid change together, every new campaign together…). */
  cat: JobCat;
  /** Exactly what changes in Amazon, in plain words, before anyone taps approve. */
  action: string;
  /** Last-30-day ad spend and sales of what this job touches (from the proposals' before-metrics): its ACoS. */
  acos?: { spend: number; sales: number };
}

export type JobCat = "waste" | "bids" | "budgets" | "campaigns" | "stock" | "promos" | "listings";
/** Section order and names. Jobs are judged on ACoS and TACoS, not ranked by estimated dollars. */
export const CATS: { id: JobCat; title: string; blurb: string }[] = [
  { id: "stock", title: "Stock", blurb: "Restock and ads on products running out." },
  { id: "waste", title: "Searches to block", blurb: "Searches with clicks and no orders, past the line where a buyer search would have sold." },
  { id: "bids", title: "Bids", blurb: "Every bid change: keywords, product targets, auto groups, Sponsored Brands, placements, variations." },
  { id: "budgets", title: "Budgets", blurb: "Daily budgets and schedules." },
  { id: "campaigns", title: "New campaigns", blurb: "Searches and products that already sell get their own campaign." },
  { id: "promos", title: "Coupons & promotions", blurb: "Occasions and audiences for this marketplace. Steps for you in Seller Central." },
  { id: "listings", title: "Listings & offers", blurb: "Suppressed listings, Buy Box and structure." },
];
export const CAT_OF: Record<JobKind, JobCat> = {
  negatives: "waste", bids_down: "bids", bids_up: "bids", auto_groups: "bids", organic: "bids", sqp_push: "bids", sb_bids: "bids", placement: "bids", best_child: "bids",
  budget_up: "budgets", budget_down: "budgets", pacing: "budgets", daypart: "budgets",
  new_campaign: "campaigns", defense: "campaigns", rank: "campaigns", structure: "listings",
  stock_ads: "stock", restock: "stock", listings: "listings", buybox: "listings", coupon: "promos", brand_promo: "promos",
};

/** What Rocco does in Amazon for each kind of job (shown on the card as "In Amazon"). Must match lib/apply.ts + lib/undo.ts. */
export const ACTION: Record<JobKind, string> = {
  negatives: "For each search below I add a negative exact keyword in the one ad group where it ran (a negative product target for an ASIN). Only that exact search stops showing your ad, and only in that ad group. Your keywords (broad, phrase and exact) stay on and keep bidding on every other search. Undo removes the negative.",
  bids_down: "I lower the bid on each keyword or product target listed, from the current bid to the new one (at most 20% in one step). Nothing else in the campaign changes. Undo puts the old bid back.",
  bids_up: "I raise the bid on each keyword or product target listed, from the current bid to the new one (at most 20% in one step, never past break-even). Undo puts the old bid back.",
  auto_groups: "In each auto campaign I change the bid of the targeting group listed (close match, loose match, substitutes or complements), at most 20% in one step. Undo puts the old bid back.",
  organic: "I lower the bid 20% on each exact keyword listed. The keyword stays on. Undo puts the old bid back.",
  sqp_push: "I raise the bid 15% on each exact keyword listed. Undo puts the old bid back.",
  sb_bids: "I change the bid on each Sponsored Brands keyword or target listed (at most 20% in one step). Undo puts the old bid back.",
  placement: "I change each campaign's placement adjustment (top of search, product pages) to the % shown. Bids don't change. Undo puts the old % back.",
  best_child: "In each ad group I add a product ad for the variation that converts best, then pause the weak variation's ad (if the better one already runs there, I only pause). Undo turns the old ad back on and pauses the added one.",
  budget_up: "I raise each campaign's daily budget to the amount shown. Bids and keywords don't change. Undo puts the old budget back.",
  budget_down: "I lower each campaign's daily budget to the amount shown. Bids and keywords don't change. Undo puts the old budget back.",
  pacing: "I raise each campaign's daily budget to the amount shown so it stops running out before evening. Undo puts the old budget back.",
  daypart: "I create an Amazon budget rule on each campaign that raises its budget by the % shown on the days (and hours) shown, and attach it. The base budget doesn't change. Undo removes the rule.",
  new_campaign: "I create one new Sponsored Products campaign (\"Rocco - Exact winners - date\", $10–50/day) with one ad group advertising the same products, and add each search as an exact keyword (competitor ASINs as product targets) at the bid shown. Then I add each one as a negative exact in the ad group it came from, so the two don't bid against each other. Undo pauses the new campaign.",
  defense: "I create one Sponsored Products campaign (\"Rocco - Brand defense\", $10/day, $0.40 bids) advertising your selling products, targeting your own product pages. Undo pauses it.",
  rank: "I create one new Sponsored Products campaign (\"Rocco - Rank - date\", $5 a search, $10–50/day) with one ad group per product, and add each search below as an exact keyword at the bid shown. Your other campaigns don't change. Undo pauses the new campaign.",
  stock_ads: "I pause this product's own product ads in every campaign. The campaigns and keywords stay on for your other products. Undo turns the ads back on.",
  restock: "I prepare the shipment plan in Seller Central with the quantities shown. Nothing ships until you confirm it there.",
  structure: "Nothing is changed automatically: these are steps for you.",
  listings: "Nothing is changed automatically: you fix the listing in Seller Central with the steps shown.",
  buybox: "Nothing is changed automatically: price and offer changes stay with you.",
  coupon: "Nothing is changed automatically: there's no API I can use for coupons, so you create it in Seller Central with the steps shown (about 3 minutes).",
  brand_promo: "Nothing is changed automatically: there's no API I can use for brand tailored promotions, so you switch them on in Seller Central with the steps shown.",
};
export interface JobExplain { why: string; effect: string; cap: string }

/** Why / expected effect / cap for a job of proposals (pure; lib/jobs.test.ts checks every kind fills all three). */
export function explainJob(kind: JobKind, ps: Proposal[], value: number): JobExplain {
  const top = [...ps].sort((a, b) => b.valueMonthly - a.valueMonthly)[0];
  const why = top ? `${top.reason}${ps.length > 1 ? ` (and ${ps.length - 1} more like it)` : ""}` : "From your latest Amazon reports.";
  const dir = kind === "bids_up" || kind === "budget_up" || kind === "pacing" || kind === "daypart" || kind === "new_campaign" || kind === "sqp_push" || kind === "best_child" ? "more sales" : kind === "auto_groups" || kind === "sb_bids" ? "more profit" : "less wasted spend";
  const effect = kind === "rank" ? "Puts your product in front of these searches so it can earn sales on them, the sales that lift organic rank. Judged like any keyword once two weeks of data are in: winners get more, losers get blocked."
    : kind === "defense" ? "Keeps competitors' ads off your own product pages and cross-sells your range. Judged on its own ACoS once two weeks of data are in."
    : value > 0 ? `~${$(value)}/mo ${dir} (estimate). Judged once two weeks of data are in, against the weeks before.` : `Brings these back to your target. Judged once two weeks of data are in, against the weeks before.`;
  const cap = top ? capLine(top.kind) ?? "" : "";
  return { why, effect, cap: `${cap.charAt(0).toUpperCase()}${cap.slice(1)}. Nothing changes until you approve (or an auto-approve rule you set matches).` };
}

const $ = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const money = (n?: number) => (typeof n === "number" ? `$${n.toFixed(2)}` : "?");

function itemOf(p: Proposal): JobItem {
  const where = p.campaign && !p.campaign.startsWith("(") ? p.campaign : "";
  // Low-stock items: the product name (from the reason, "Name: N days of stock…"), not the SKU code.
  const perCampaign = p.kind === "budget" || p.kind === "placement" || p.kind === "pacing" || p.kind === "daypart";
  const label = perCampaign ? p.campaign : p.kind === "ads_down" && p.reason.includes(": ") ? p.reason.split(": ")[0] : /=/.test(p.target) ? targetLabel(p.target) : `“${p.matchType === "product" || p.matchType === "negative product" ? p.target.toUpperCase() : p.target}”`;
  const change = p.kind === "bid" || p.kind === "budget" || p.kind === "pacing" ? `${money(p.current)} → ${money(p.proposed)}`
    : p.kind === "placement" ? (typeof p.current === "number" && typeof p.proposed === "number" ? `${p.target}: ${p.current}% → ${p.proposed}%` : `${p.target}: ${(p.changePct ?? 0) > 0 ? "+" : ""}${p.changePct ?? 0} points`)
    : p.kind === "daypart" && p.rule ? `+${p.rule.raisePct}% budget on ${p.rule.days.map((d) => d.slice(0, 1) + d.slice(1, 3).toLowerCase()).join(", ")}${p.rule.hours ? `, ${p.rule.hours.start.slice(0, 5)}–${p.rule.hours.end.slice(0, 5)}` : ""}`
    : p.kind === "harvest" && p.proposed ? `${p.matchType === "product" ? "product target" : "exact"}, bid ${money(p.proposed)}`
    : p.kind === "defense" ? `product target on your own page, bid ${money(p.proposed)}`
    : p.kind === "rank" ? `exact, bid ${money(p.proposed)} · for ${p.adGroup || p.asin || ""}`
    : p.kind === "child" && p.swap ? `ad moves to ${p.swap.to}` : "";
  // The rule's reason with its numbers (e.g. a negative's clicks-per-order line), for the jobs where it's the "why".
  const why = ["negative", "placement", "pacing", "daypart", "defense", "child", "rank"].includes(p.kind) || /^[AOQV]\d/.test(p.code) ? p.reason : undefined;
  return { code: p.code, label, detail: [change, perCampaign ? "" : where].filter(Boolean).join(" · "), value: p.valueMonthly, ...(why ? { why } : {}) };
}

const META: Record<Exclude<JobKind, "restock" | "listings" | "buybox" | "coupon" | "brand_promo">, { icon: string; title: (n: number, v: number) => string; summary: (n: number, v: number) => string; mode: JobMode }> = {
  negatives: { icon: "✂️", mode: "auto", title: (n) => `Block ${s(n, "search", "searches")} that waste money`, summary: (_, v) => `They get clicks but no orders. Blocking them saves ~${$(v)}/mo.` },
  bids_down: { icon: "📉", mode: "auto", title: (n) => `Lower ${s(n, "bid")} that overspend`, summary: (_, v) => v > 0 ? `Above your target ACoS. ~${$(v)}/mo more profit, after the sales a lower bid gives up (est.).` : `Above your target ACoS, still under break-even: brings them back to your goal.` },
  bids_up: { icon: "📈", mode: "auto", title: (n) => `Raise ${s(n, "bid")} on winners`, summary: (_, v) => v > 0 ? `Profitable and under target ACoS: ~${$(v)}/mo more profit from the extra sales (est.).` : `Profitable and under target ACoS: room to win more sales.` },
  new_campaign: { icon: "🌱", mode: "create", title: (n) => `New exact campaign: ${s(n, "proven search", "proven searches")}`, summary: () => `These searches already sell. I'll give them their own exact campaign and stop paying twice for them in the old one.` },
  budget_up: { icon: "💰", mode: "auto", title: (n) => `Raise ${s(n, "budget")} on profitable campaigns`, summary: (_, v) => `They run out of money while under target ACoS. ~${$(v)}/mo more sales.` },
  budget_down: { icon: "🧯", mode: "auto", title: (n) => `Cut ${s(n, "budget")} on losing campaigns`, summary: (_, v) => `Spending above breakeven. ~${$(v)}/mo back while bids get fixed.` },
  placement: { icon: "🎯", mode: "auto", title: (n) => `Tune ${s(n, "placement")}: top of search vs product pages`, summary: (_, v) => v > 0 ? `Raise the placement that converts under target, lower the one above break-even (±20 points max). ~${$(v)}/mo (est.).` : `Raise the placement that converts under target, lower the one above break-even (±20 points max).` },
  pacing: { icon: "⏱️", mode: "auto", title: (n) => `Keep ${s(n, "winner")} running all day`, summary: (_, v) => `Profitable, but they hit their daily budget on many days and stop showing (from daily totals). ~${$(v)}/mo more sales (est.).` },
  daypart: { icon: "📅", mode: "auto", title: (n) => `Day-of-week schedule: more budget on your best days (${s(n, "campaign")})`, summary: (_, v) => `An Amazon budget rule raises the budget only on the days that convert best. ~${$(v)}/mo more sales (est.).` },
  stock_ads: { icon: "📦", mode: "manual", title: (n) => `Ease ads on ${s(n, "low-stock product")}`, summary: () => `Don't pay for clicks you can't ship.` },
  structure: { icon: "🧹", mode: "manual", title: (n) => `Clean up ${s(n, "structure issue")}`, summary: () => `Overlaps and leaks between campaigns.` },
  auto_groups: { icon: "🎛️", mode: "auto", title: (n) => `Auto campaigns: give ${s(n, "targeting group")} ${n === 1 ? "its" : "their"} own bid`, summary: (_, v) => `Close match, loose match, substitutes and complements rarely earn the same. Each gets the bid its numbers earn (±20% max).${v > 0 ? ` ~${$(v)}/mo (est.).` : ""}` },
  organic: { icon: "🌿", mode: "auto", title: (n) => `Stop paying for ${s(n, "search", "searches")} you already win for free`, summary: (_, v) => `You get a big share of these searches' clicks without ads. A 20% lower bid tests whether the sales come in anyway.${v > 0 ? ` ~${$(v)}/mo back (est.).` : ""}` },
  sqp_push: { icon: "🚀", mode: "auto", title: (n) => `Push ${s(n, "search", "searches")} where you out-convert the market`, summary: () => `Shoppers who click you buy more than average on these, and you get few of their clicks. +15% on their exact keywords.` },
  sb_bids: { icon: "🏷️", mode: "auto", title: (n) => `Sponsored Brands: tune ${s(n, "bid")}`, summary: (_, v) => `Your brand ads get the same discipline as product ads: down above break-even, up on cheap winners.${v > 0 ? ` ~${$(v)}/mo (est.).` : ""}` },
  rank: { icon: "🔎", mode: "create", title: (n) => `Searches to rank for: ${s(n, "search", "searches")} you don't bid on yet`, summary: () => `Popular searches that describe your products (Amazon Brand Analytics and Amazon's own suggestions). One new exact campaign, $5 a search a day, capped.` },
  defense: { icon: "🛡️", mode: "create", title: (n) => `Defend ${s(n, "product page")} from competitor ads`, summary: () => `One campaign that shows your other products on your own pages, so competitors can't buy those slots. $10/day, $0.40 bids.` },
  best_child: { icon: "🧬", mode: "auto", title: (n) => `Advertise the variation that converts best (${s(n, "ad group")})`, summary: (_, v) => `The ad runs on a size or colour that converts far worse than its sibling. I swap the ad; Undo swaps it back.${v > 0 ? ` ~${$(v)}/mo more sales (est.).` : ""}` },
};

/** Pro-tactic bids keep kind "bid" (same apply, caps, undo and result check) but get their own job by code letter. */
const PRO_BID: Record<string, keyof typeof META> = { A: "auto_groups", O: "organic", Q: "sqp_push", V: "sb_bids" };

export function kindOf(p: Proposal): keyof typeof META {
  if (p.kind === "bid" && PRO_BID[p.code.charAt(0)]) return PRO_BID[p.code.charAt(0)];
  if (p.kind === "defense") return "defense";
  if (p.kind === "rank") return "rank";
  if (p.kind === "child") return "best_child";
  if (p.kind === "negative") return "negatives";
  if (p.kind === "bid") return (p.proposed ?? 0) < (p.current ?? 0) ? "bids_down" : "bids_up";
  if (p.kind === "harvest") return "new_campaign";
  if (p.kind === "budget") return (p.proposed ?? 0) < (p.current ?? 0) ? "budget_down" : "budget_up";
  if (p.kind === "ads_down") return "stock_ads";
  return p.kind as "placement" | "structure" | "pacing" | "daypart";
}

/** New campaign job with competitor ASINs among the winners (they go into a product-targeting campaign). */
export function winnersTitle(ps: Proposal[]): string {
  const prod = ps.filter((p) => p.matchType === "product").length, kw = ps.length - prod;
  return kw ? `New campaigns: ${s(kw, "proven search", "proven searches")} + ${s(prod, "competitor product")}` : `New product-targeting campaign: ${s(prod, "competitor product")} that ${prod === 1 ? "sells" : "sell"}`;
}

export function restockTitle(n: number, out: number): string {
  if (out >= n) return n === 1 ? "Restock 1 product: it's out of stock" : `Restock ${n} products: they're out of stock`;
  if (out > 0) return `Restock ${n} products (${out} already out of stock)`;
  return n === 1 ? "Restock 1 product before it runs out" : `Restock ${n} products before they run out`;
}

/** Seller Central jobs from the latest reports (steps, not approvals). */
type Base = Omit<Job, "cat" | "action">;
function sellerJobs(snaps: { inv?: Snapshot; biz?: Snapshot; lh?: Snapshot }): Base[] {
  const out: Base[] = [];
  const f = (x?: Snapshot) => (x?.extra?.findings ?? []) as { title: string; detail?: string; valueMonthly?: number }[];
  const atRisk = Number(snaps.inv?.stats.atRisk ?? 0);
  if (atRisk > 0) {
    // Only the running-out findings (the inventory report also flags overstock and dead stock: different jobs).
    const items = (f(snaps.inv) as { title: string; detail?: string; valueMonthly?: number; restock?: { sku: string; suggest: number } }[]).filter((x) => x.restock || /stock left|run(s)? out|out of stock/i.test(`${x.title} ${x.detail ?? ""}`)).slice(0, 8).map((x, i) => ({ code: `R${i + 1}`, label: x.title, detail: x.detail ?? "", value: x.valueMonthly ?? 0, ...(x.restock ? { sku: x.restock.sku, qty: x.restock.suggest } : {}) }));
    out.push({ id: "restock", kind: "restock", icon: "🚚", title: restockTitle(atRisk, items.filter((x) => /out of stock/i.test(x.label)).length), summary: "Running out costs sales and ranking. Send a shipment to FBA now.", value: items.reduce((t, x) => t + x.value, 0), mode: "manual", codes: [], items, steps: "Seller Central → Inventory → FBA Inventory → Restock Inventory, then Send to Amazon for these SKUs." });
  }
  const notSelling = Number(snaps.lh?.stats.problems ?? 0);
  if (notSelling > 0) out.push({ id: "listings", kind: "listings", icon: "🚨", title: `Fix ${s(notSelling, "listing")} that can't sell`, summary: "Suppressed or inactive listings: every day off is lost sales.", value: 0, mode: "manual", codes: [], items: f(snaps.lh).slice(0, 8).map((x, i) => ({ code: `L${i + 1}`, label: x.title, detail: x.detail ?? "", value: 0 })), steps: "Seller Central → Inventory → Manage All Inventory → filter Inactive/Suppressed → Fix." });
  const bb = Number(snaps.biz?.stats.buyBoxLow ?? 0);
  if (bb > 0) out.push({ id: "buybox", kind: "buybox", icon: "⚠️", title: `Win back the Buy Box on ${s(bb, "product")}`, summary: "Without the Buy Box, ads and organic traffic don't turn into your sales.", value: 0, mode: "manual", codes: [], items: [], steps: "Seller Central → Pricing → Manage Pricing: check competing offers, price and stock for these ASINs." });
  return out;
}

const RISK: JobKind[] = ["restock", "listings", "buybox", "stock_ads"];

/** Why a job is steps for you, not one tap (honest, so a manual card never feels like a missing button). */
export const MANUAL_WHY: Partial<Record<JobKind, string>> = {
  restock: "Steps for you in Seller Central (about 10 minutes). Connect Amazon directly and I create the shipment plan for you.",
  listings: "You do this one: fixing a suppressed listing means editing it in Seller Central.",
  buybox: "You do this one: price and offer changes stay with you.",
  stock_ads: "It still has some stock, so I don't pause its ads: lower its bids by hand until the shipment lands. Once it's out of stock, pausing is one tap.",
  placement: "You do this one: this report has no current placement %s, so I give the change in points. Connect Amazon directly and it's one tap.",
  structure: "You do this one for now: structure fixes need a look before anything moves.",
};

/** Spend and sales (last 30 days) of what a job touches, from each proposal's before-metrics: the job's ACoS. */
function acosOf(ps: Proposal[]): { acos?: { spend: number; sales: number } } {
  const m = ps.map((p) => p.before).filter((b): b is NonNullable<Proposal["before"]> => !!b);
  if (!m.length) return {};
  const spend = Math.round(m.reduce((t, b) => t + b.spendPerDay * 30, 0)), sales = Math.round(m.reduce((t, b) => t + b.salesPerDay * 30, 0));
  return spend > 0 ? { acos: { spend, sales } } : {};
}

export function buildJobs(proposals: Proposal[], o: { plan?: ManagerView | null; inv?: Snapshot; biz?: Snapshot; lh?: Snapshot; promos?: Base[] } = {}): Job[] {
  const groups = new Map<keyof typeof META, Proposal[]>();
  for (const p of proposals) { const k = kindOf(p); groups.set(k, [...(groups.get(k) ?? []), p]); }
  const picked = new Map<string, { order: number; why: string }>();
  (o.plan?.picks ?? []).forEach((pk, i) => pk.codes.forEach((c) => picked.set(c, { order: i, why: pk.why })));

  const jobs: (Base & { rank: number })[] = [];
  for (const [k, ps] of groups) {
    const m = META[k];
    const sorted = [...ps].sort((a, b) => (picked.has(a.code) ? 0 : 1) - (picked.has(b.code) ? 0 : 1) || b.valueMonthly - a.valueMonthly);
    const value = ps.reduce((t, p) => t + p.valueMonthly, 0);
    const pick = sorted.map((p) => picked.get(p.code)).filter(Boolean).sort((a, b) => a!.order - b!.order)[0];
    jobs.push({
      // Out of stock: pausing that SKU's own ads is one tap (lib/stock-ads.ts). Still some stock: steps for you.
      id: k, kind: k, icon: m.icon, mode: k === "stock_ads" && ps.every((p) => p.current === 0) ? "auto" : k === "placement" && !ps.every((p) => p.placementAdj && typeof p.current === "number" && typeof p.proposed === "number") ? "manual" : m.mode,
      title: k === "new_campaign" && ps.some((p) => p.matchType === "product") ? winnersTitle(ps) : k === "stock_ads" && ps.every((p) => p.current === 0) ? `Pause ads on ${s(ps.length, "out-of-stock product")}` : k === "daypart" && ps.some((p) => p.rule?.hours) ? `Day-and-hour schedule: more budget when you convert best (${s(ps.length, "campaign")})` : m.title(ps.length, value),
      summary: k === "new_campaign" && ps.some((p) => p.matchType === "product") ? "These already sell. Searches get their own exact campaign, competitor products their own product-targeting campaign, and I stop paying twice for them in the old ones." : k === "stock_ads" && ps.every((p) => p.current === 0) ? "Clicks can't turn into sales until stock lands. I pause its own product ads; Undo turns them back on." : m.summary(ps.length, value), value,
      codes: sorted.map((p) => p.code), items: sorted.map((p) => ({ ...itemOf(p), picked: picked.has(p.code) })), why: pick?.why, explain: explainJob(k, ps, value), ...acosOf(ps),
      rank: pick ? pick.order : 100 + (RISK.includes(k) ? -50 : 0) - Math.min(value, 49_999) / 1000,
    });
  }
  for (const j of sellerJobs(o)) jobs.push({ ...j, explain: { why: j.summary, effect: j.value > 0 ? `~${$(j.value)}/mo at stake (estimate).` : "Keeps the product selling.", cap: "Steps for you, or one tap with approval: nothing changes in Amazon on its own." }, rank: 40 + RISK.indexOf(j.kind) });
  for (const j of o.promos ?? []) jobs.push({ ...j, rank: 60 });
  // Sections in a fixed order (stock, blocks, bids, budgets, new campaigns, promotions, listings); inside a section,
  // Rocco's picks and risk first. Estimated dollars no longer decide the order.
  const order = (k: JobKind) => CATS.findIndex((c) => c.id === CAT_OF[k]);
  return jobs.sort((a, b) => order(a.kind) - order(b.kind) || a.rank - b.rank).map(({ rank: _rank, ...j }) => {
    const full: Job = { ...j, cat: CAT_OF[j.kind], action: ACTION[j.kind] };
    return full.mode === "manual" && MANUAL_WHY[full.kind] ? { ...full, manualWhy: MANUAL_WHY[full.kind] } : full;
  });
}
