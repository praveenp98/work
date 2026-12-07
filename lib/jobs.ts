import type { Proposal } from "./rules/types";
import type { ManagerView, Snapshot } from "./store/types";
import { capLine } from "./amazon/caps";

/**
 * Today's work, the way an Amazon manager actually works: a few jobs, not 20 cards of single bid tweaks.
 *   Block wasteful searches · Lower bids that overspend · Raise bids on winners · New exact campaign from winners ·
 *   Raise budgets on winners · Cut budgets on losers · Placements · Low-stock ads · Structure,
 * plus Seller Central jobs from the latest reports (restock, listings not selling, Buy Box).
 * Each job is approved once (all its changes, or the ones left ticked). Claude's picks decide the order and the
 * "why now" line; without them, risks first, then money.
 */
export type JobKind = "negatives" | "bids_down" | "bids_up" | "new_campaign" | "budget_up" | "budget_down" | "placement" | "pacing" | "daypart" | "stock_ads" | "structure" | "restock" | "listings" | "buybox";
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
}
export interface JobExplain { why: string; effect: string; cap: string }

/** Why / expected effect / cap for a job of proposals (pure; lib/jobs.test.ts checks every kind fills all three). */
export function explainJob(kind: JobKind, ps: Proposal[], value: number): JobExplain {
  const top = [...ps].sort((a, b) => b.valueMonthly - a.valueMonthly)[0];
  const why = top ? `${top.reason}${ps.length > 1 ? ` (and ${ps.length - 1} more like it)` : ""}` : "From your latest Amazon reports.";
  const dir = kind === "bids_up" || kind === "budget_up" || kind === "pacing" || kind === "daypart" || kind === "new_campaign" ? "more sales" : "less wasted spend";
  const effect = value > 0 ? `~${$(value)}/mo ${dir} (estimate). Measured against the 7 days before, a week after it's made.` : `Brings these back to your target. Measured against the 7 days before, a week after it's made.`;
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
  const label = perCampaign ? p.campaign : p.kind === "ads_down" && p.reason.includes(": ") ? p.reason.split(": ")[0] : `“${p.matchType === "product" || p.matchType === "negative product" ? p.target.toUpperCase() : p.target}”`;
  const change = p.kind === "bid" || p.kind === "budget" || p.kind === "pacing" ? `${money(p.current)} → ${money(p.proposed)}`
    : p.kind === "placement" ? (typeof p.current === "number" && typeof p.proposed === "number" ? `${p.target}: ${p.current}% → ${p.proposed}%` : `${p.target}: ${(p.changePct ?? 0) > 0 ? "+" : ""}${p.changePct ?? 0} points`)
    : p.kind === "daypart" && p.rule ? `+${p.rule.raisePct}% budget on ${p.rule.days.map((d) => d.slice(0, 1) + d.slice(1, 3).toLowerCase()).join(", ")}${p.rule.hours ? `, ${p.rule.hours.start.slice(0, 5)}–${p.rule.hours.end.slice(0, 5)}` : ""}`
    : p.kind === "harvest" && p.proposed ? `${p.matchType === "product" ? "product target" : "exact"}, bid ${money(p.proposed)}` : "";
  // The rule's reason with its numbers (e.g. a negative's clicks-per-order line), for the jobs where it's the "why".
  const why = ["negative", "placement", "pacing", "daypart"].includes(p.kind) ? p.reason : undefined;
  return { code: p.code, label, detail: [change, perCampaign ? "" : where].filter(Boolean).join(" · "), value: p.valueMonthly, ...(why ? { why } : {}) };
}

const META: Record<Exclude<JobKind, "restock" | "listings" | "buybox">, { icon: string; title: (n: number, v: number) => string; summary: (n: number, v: number) => string; mode: JobMode }> = {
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
};

export function kindOf(p: Proposal): keyof typeof META {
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
function sellerJobs(snaps: { inv?: Snapshot; biz?: Snapshot; lh?: Snapshot }): Job[] {
  const out: Job[] = [];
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

export function buildJobs(proposals: Proposal[], o: { plan?: ManagerView | null; inv?: Snapshot; biz?: Snapshot; lh?: Snapshot } = {}): Job[] {
  const groups = new Map<keyof typeof META, Proposal[]>();
  for (const p of proposals) { const k = kindOf(p); groups.set(k, [...(groups.get(k) ?? []), p]); }
  const picked = new Map<string, { order: number; why: string }>();
  (o.plan?.picks ?? []).forEach((pk, i) => pk.codes.forEach((c) => picked.set(c, { order: i, why: pk.why })));

  const jobs: (Job & { rank: number })[] = [];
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
      codes: sorted.map((p) => p.code), items: sorted.map((p) => ({ ...itemOf(p), picked: picked.has(p.code) })), why: pick?.why, explain: explainJob(k, ps, value),
      rank: pick ? pick.order : 100 + (RISK.includes(k) ? -50 : 0) - Math.min(value, 49_999) / 1000,
    });
  }
  for (const j of sellerJobs(o)) jobs.push({ ...j, explain: { why: j.summary, effect: j.value > 0 ? `~${$(j.value)}/mo at stake (estimate).` : "Keeps the product selling.", cap: "Steps for you, or one tap with approval: nothing changes in Amazon on its own." }, rank: 40 + RISK.indexOf(j.kind) });
  return jobs.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...j }) => (j.mode === "manual" && MANUAL_WHY[j.kind] ? { ...j, manualWhy: MANUAL_WHY[j.kind] } : j));
}
