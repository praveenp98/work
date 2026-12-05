import type { PlacementName, PlacementRow } from "../parsers/placement";
import { r2, type Analysis, type Finding, type Proposal } from "./types";

const LABEL: Record<PlacementName, string> = { top: "Top of search", rest: "Rest of search", product: "Product pages", other: "Other" };

/** Steps (Dec 5, Placement Boost): at most ±20 points per change, never above Amazon's 900% or below 0%. */
export const PLACEMENT_STEP_MAX = 20;
export const PLACEMENT_MAX = 900;
/** Enough data to judge a placement: clicks, and for a raise at least two orders (one lucky order isn't a pattern). */
const MIN_CLICKS = 20, MIN_ORDERS_UP = 2, MIN_SPEND_DOWN = 20;

interface Agg { clicks: number; spend: number; sales: number; orders: number }
const acosOf = (e: Agg) => (e.sales > 0 ? e.spend / e.sales : Infinity);
const pctTxt = (a: number) => (Number.isFinite(a) ? `${Math.round(a * 100)}%` : "no sales");

/**
 * Placement Boost: compare each placement's ACoS (Top of search, Product pages) with the target, rest of search shown
 * as the baseline.
 *  - Converts well under target (ACoS ≤ 80% of target, ≥ 20 clicks, ≥ 2 orders) → raise its adjustment: +20 points
 *    when ACoS is under 60% of target, else +10 (≤ 900%).
 *  - Above break-even (≥ $20 spend) → lower it by up to 20 points (not below 0%). Already at 0%: a finding only
 *    (the fix is in bids and search terms, Amazon can't go under 0).
 *  - One change per campaign per day (a cut first); the other placement waits for the next day's data.
 * With the current adjustments known (the daily pull joins them from Amazon's campaign settings) each proposal carries
 * old → new % and is applied in one tap (AMAZON_ADS_CAMPAIGNS_UPDATE placementBidAdjustments, undo restores the old
 * list). From an uploaded report (no current %), the change is said in points and made by hand.
 * $ estimate (only when the report's days are known): a +p-point move on a placement at c% scales its bids by about
 * p/(100+c), and clicks, spend and sales with it (the same simple, conservative model as bid moves): profit change =
 * share × (sales × break-even − spend), counted only when it's a gain.
 */
export function analyzePlacements(rows: PlacementRow[], s: { targetAcos: number; breakevenAcos: number; days?: number | null }): Analysis {
  const byCamp = new Map<string, Map<PlacementName, Agg>>();
  const ids = new Map<string, string>();
  const adj = new Map<string, Partial<Record<PlacementName, number>>>();
  for (const r of rows) {
    if (r.campaignId) ids.set(r.campaign, r.campaignId);
    if (r.adjustments) adj.set(r.campaign, r.adjustments);
    const m = byCamp.get(r.campaign) ?? new Map<PlacementName, Agg>();
    const e = m.get(r.placement) ?? { clicks: 0, spend: 0, sales: 0, orders: 0 };
    e.clicks += r.clicks; e.spend += r.spend; e.sales += r.sales; e.orders += r.orders;
    m.set(r.placement, e);
    byCamp.set(r.campaign, m);
  }
  const findings: Finding[] = [];
  const proposals: Proposal[] = [];
  const perMonth = (n: number) => (s.days ? r2((n * 30) / s.days) : 0);
  let n = 0;
  for (const [camp, m] of byCamp) {
    const rest = m.get("rest");
    const base = rest && rest.clicks >= 10 ? ` vs ${pctTxt(acosOf(rest))} on rest of search` : "";
    const cur = adj.get(camp);
    const cand: Proposal[] = [];
    for (const pl of ["top", "product"] as const) {
      const e = m.get(pl);
      if (!e || e.clicks < MIN_CLICKS) continue;
      const a = acosOf(e);
      const now = cur ? cur[pl] ?? 0 : undefined;
      const idsOf = ids.get(camp) ? { campaignId: ids.get(camp)! } : undefined;
      const stats = `${LABEL[pl]}: ${pctTxt(a)} ACoS on ${e.clicks} clicks and ${e.orders} order${e.orders === 1 ? "" : "s"}${base} (your target ${Math.round(s.targetAcos * 100)}%, break-even ${Math.round(s.breakevenAcos * 100)}%).`;
      if (a <= s.targetAcos * 0.8 && e.orders >= MIN_ORDERS_UP) {
        if (now !== undefined && now >= PLACEMENT_MAX) continue;
        const step = Math.min(PLACEMENT_STEP_MAX, a <= s.targetAcos * 0.6 ? 20 : 10);
        const to = now === undefined ? undefined : Math.min(PLACEMENT_MAX, now + step);
        const moved = to === undefined ? step : to - now!;
        const share = moved / (100 + (now ?? 0));
        const gain = Math.max(0, share * (e.sales * s.breakevenAcos - e.spend));
        cand.push({
          code: "", kind: "placement", campaign: camp, adGroup: "", target: LABEL[pl], current: now, proposed: to, changePct: moved,
          reason: `${stats} It converts under target, so it can take more: ${to === undefined ? `raise its adjustment by +${moved} points` : `raise its adjustment ${now}% → ${to}%`} (at most ${PLACEMENT_STEP_MAX} points per change).`,
          valueMonthly: perMonth(gain), ids: idsOf, ...(cur ? { placementAdj: { top: cur.top ?? 0, product: cur.product ?? 0, rest: cur.rest ?? 0 } } : {}),
          undo: now === undefined ? `Set the ${LABEL[pl]} adjustment back to its previous %.` : `Set the ${LABEL[pl]} adjustment back to ${now}%.`,
        });
        findings.push({ severity: "medium", title: `${camp}: ${LABEL[pl]} is your sweet spot`, detail: `${pctTxt(a)} ACoS on ${e.clicks} clicks, $${Math.round(e.sales)} sales. More of this placement is cheap growth.`, line: `${LABEL[pl]} is printing money and you're tiptoeing.`, valueMonthly: perMonth(gain) });
      } else if (a > s.breakevenAcos && e.spend >= MIN_SPEND_DOWN) {
        const waste = Math.max(0, e.spend - e.sales * s.breakevenAcos);
        if (now === 0) {
          findings.push({ severity: "high", title: `${camp}: ${LABEL[pl]} loses money`, detail: `${pctTxt(a)} ACoS on $${Math.round(e.spend)} spend, and its adjustment is already 0%. The fix is in this campaign's bids and search terms.`, line: `${LABEL[pl]} is where your budget goes to nap.`, valueMonthly: perMonth(waste) });
          continue;
        }
        const to = now === undefined ? undefined : Math.max(0, now - PLACEMENT_STEP_MAX);
        const moved = to === undefined ? PLACEMENT_STEP_MAX : now! - to;
        const share = moved / (100 + (now ?? 0));
        cand.push({
          code: "", kind: "placement", campaign: camp, adGroup: "", target: LABEL[pl], current: now, proposed: to, changePct: -moved,
          reason: `${stats} It costs more than it earns: ${to === undefined ? `lower its adjustment by up to ${moved} points (not below 0%)` : `lower its adjustment ${now}% → ${to}%`}.`,
          valueMonthly: perMonth(share * waste), ids: idsOf, ...(cur ? { placementAdj: { top: cur.top ?? 0, product: cur.product ?? 0, rest: cur.rest ?? 0 } } : {}),
          undo: now === undefined ? `Restore the ${LABEL[pl]} adjustment to its previous %.` : `Set the ${LABEL[pl]} adjustment back to ${now}%.`,
        });
        findings.push({ severity: "high", title: `${camp}: ${LABEL[pl]} loses money`, detail: `${pctTxt(a)} ACoS on $${Math.round(e.spend)} spend.`, line: `${LABEL[pl]} is where your budget goes to nap.`, valueMonthly: perMonth(waste) });
      }
    }
    // One placement change per campaign per day (a cut before a raise, then the bigger $): each change is sent as the
    // campaign's full adjustment list, so one at a time keeps every change, its result check and its undo separate.
    const pick = cand.sort((x, y) => Number((x.changePct ?? 0) > 0) - Number((y.changePct ?? 0) > 0) || y.valueMonthly - x.valueMonthly)[0];
    if (pick) { n++; proposals.push({ ...pick, code: `P${n}` }); }
  }
  const spend = rows.reduce((a, r) => a + r.spend, 0), sales = rows.reduce((a, r) => a + r.sales, 0);
  return {
    reportType: "sp_placement",
    headline: `${byCamp.size} campaigns by placement · ACoS ${sales ? Math.round((spend / sales) * 100) : 0}%. ${proposals.length ? `${proposals.length} placement adjustments to make.` : "Placements look balanced."}`,
    findings, proposals,
    stats: { campaigns: byCamp.size, spend: r2(spend), sales: r2(sales) },
  };
}

/** Amazon's names for the adjustments Rocco sends (DataDoe AMAZON_ADS_CAMPAIGNS_UPDATE placementBidAdjustments). */
export const AMAZON_PLACEMENT: Record<"top" | "product" | "rest", string> = { top: "TOP_OF_SEARCH", product: "PRODUCT_PAGE", rest: "REST_OF_SEARCH" };
export const placementKey = (label: string): "top" | "product" | "rest" | null => (label === LABEL.top ? "top" : label === LABEL.product ? "product" : label === LABEL.rest ? "rest" : null);

/** The full list to send: the campaign's current adjustments with this one placement changed. */
export function placementList(current: Partial<Record<"top" | "product" | "rest", number>>, change?: { key: "top" | "product" | "rest"; to: number }) {
  const v = { top: current.top ?? 0, product: current.product ?? 0, rest: current.rest ?? 0, ...(change ? { [change.key]: change.to } : {}) };
  return (Object.keys(AMAZON_PLACEMENT) as ("top" | "product" | "rest")[]).map((k) => ({ placement: AMAZON_PLACEMENT[k], percentage: Math.max(0, Math.min(PLACEMENT_MAX, Math.round(v[k]))) }));
}

/**
 * Current adjustments from Amazon's campaign settings (DataDoe amazon_ads_campaigns_raw
 * ad_campaign_optimization_placement_bid_adjustments, "same as the Amazon Ads API payload"). Read defensively: any
 * list of { placement, percentage } anywhere in the JSON. A placement that isn't listed is 0%.
 */
export function parseAdjustments(json: unknown): Partial<Record<"top" | "product" | "rest", number>> | null {
  let v: unknown = json;
  if (typeof v === "string") { if (!v.trim()) return { top: 0, product: 0, rest: 0 }; try { v = JSON.parse(v); } catch { return null; } }
  if (v === null || v === undefined) return { top: 0, product: 0, rest: 0 };
  const out: Partial<Record<"top" | "product" | "rest", number>> = { top: 0, product: 0, rest: 0 };
  let found = false;
  const walk = (x: unknown) => {
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    const p = String(o.placement ?? o.predicate ?? "").toUpperCase();
    const pc = Number(o.percentage ?? o.percent);
    if (p && Number.isFinite(pc)) {
      const k = /TOP/.test(p) ? "top" : /PRODUCT|DETAIL/.test(p) ? "product" : /REST/.test(p) ? "rest" : null;
      if (k) { out[k] = pc; found = true; }
      return;
    }
    Object.values(o).forEach(walk);
  };
  walk(v);
  return found || (Array.isArray(v) && v.length === 0) || typeof v === "object" ? out : null;
}
