/**
 * Repricer awareness (Dec 3, 2026, Praveen's review item 17; docs/RESELLER.md). Pure, tested in lib/repricer.test.ts.
 *
 * Rocco sets a price through the Listings API. If the seller runs a repricer (Amazon's Automate Pricing or a
 * third-party one), it overwrites that price within minutes, so a one-tap match is pointless and confusing.
 * No official API says "a repricer is active": SP-API has no Automate Pricing endpoint, DataDoe's 103 Action types
 * have none (lib/doe-actions-data.ts), and its export catalog has no repricer/automation table (checked Dec 3:
 * /exports/sources for "pricing", "automate pricing", "repricer" returned profit, pricing-health and any-offer-changed
 * notification tables only). So Rocco works it out from evidence:
 *  - a small per-SKU price history (≤ 14 points) from each live Buy Box check, plus every price Rocco itself sets
 *    (Buy Box match, aged drop, undo). The daily FBA Inventory Health price is NOT used: it lags up to a day and would
 *    look like a flip-flop next to a live read.
 *  - suspected when the SKU's own price changed ≥ 2 times in 48 h without Rocco, or moved away from a price Rocco set
 *    within 24 h of setting it.
 *  - or the team says so: "I use a repricer" (per Amazon account).
 * Then the Buy Box card is read-only for that SKU (all SKUs with the toggle): no Match button, just why it keeps losing.
 */

export interface PricePoint { at: string; p: number; by?: "rocco" }
/** account → sku → points, oldest first. */
export type PriceHistory = Record<string, Record<string, PricePoint[]>>;

export const HISTORY_POINTS = 14;
export const SUSPECT = { changes: 2, windowH: 48, revertH: 24 } as const;
const same = (a: number, b: number) => Math.abs(a - b) < 0.005;
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Add observed prices to one SKU map (returns a new map). An observation is only stored when the price differs from
 * the last point (so a point = "the price became this, seen at"). Rocco's own writes are always stored, marked
 * by: "rocco". At most HISTORY_POINTS per SKU and 400 SKUs.
 */
export function notePrices(hist: Record<string, PricePoint[]> | undefined, seen: { sku: string; price?: number }[], at: string, by?: "rocco"): Record<string, PricePoint[]> {
  const out: Record<string, PricePoint[]> = { ...(hist ?? {}) };
  for (const s of seen) {
    if (!s.sku || !(typeof s.price === "number" && s.price > 0 && Number.isFinite(s.price))) continue;
    const pts = [...(out[s.sku] ?? [])];
    const last = pts.at(-1);
    if (!by && last && same(last.p, s.price)) continue;
    if (last && new Date(at).getTime() < new Date(last.at).getTime()) continue; // never rewrite the past
    pts.push({ at, p: r2(s.price), ...(by ? { by } : {}) });
    out[s.sku] = pts.slice(-HISTORY_POINTS);
  }
  const skus = Object.keys(out);
  if (skus.length > 400) for (const k of skus.sort((a, b) => (out[a].at(-1)?.at ?? "").localeCompare(out[b].at(-1)?.at ?? "")).slice(0, skus.length - 400)) delete out[k];
  return out;
}

export interface Suspicion { suspected: boolean; why?: string; at?: string }

/** Does this SKU's own price history look like a repricer at work? */
export function repricerSuspected(points: PricePoint[] | undefined, now = new Date()): Suspicion {
  const pts = points ?? [];
  const t = (p: PricePoint) => new Date(p.at).getTime();
  const nowT = now.getTime();
  // Changes Rocco didn't make: the price moved between two points and the newer one isn't Rocco's own write.
  const foreign: PricePoint[] = [];
  for (let i = 1; i < pts.length; i++) if (pts[i].by !== "rocco" && !same(pts[i].p, pts[i - 1].p)) foreign.push(pts[i]);
  const recent = foreign.filter((p) => nowT - t(p) <= SUSPECT.windowH * 3_600_000);
  if (recent.length >= SUSPECT.changes) return { suspected: true, why: `Your price changed ${recent.length} times in the last ${SUSPECT.windowH} hours without Rocco`, at: recent.at(-1)!.at };
  // A price Rocco set that something else moved within a day (the last 7 days only).
  for (let i = pts.length - 1; i >= 1; i--) {
    const prev = pts[i - 1], cur = pts[i];
    if (prev.by !== "rocco" || cur.by === "rocco" || same(cur.p, prev.p)) continue;
    if (nowT - t(prev) > 7 * 86_400_000) break;
    if (t(cur) - t(prev) <= SUSPECT.revertH * 3_600_000) {
      const back = pts[i - 2] && same(pts[i - 2].p, cur.p);
      return { suspected: true, why: `${back ? "Changed back" : "Changed"} to ${cur.p.toFixed(2)} within ${Math.max(1, Math.round((t(cur) - t(prev)) / 3_600_000))} h of Rocco setting ${prev.p.toFixed(2)}`, at: cur.at };
    }
  }
  return { suspected: false };
}

/** Read-only for this SKU? The team toggle wins; else the evidence. */
export function readOnlyOf(toggle: boolean | undefined, points: PricePoint[] | undefined, now = new Date()): { readOnly: boolean; why?: string } {
  if (toggle) return { readOnly: true, why: "You use a repricer (your setting)" };
  const s = repricerSuspected(points, now);
  return s.suspected ? { readOnly: true, why: `Looks like a repricer: ${s.why}` } : { readOnly: false };
}

// ---------------------------------------------------------------- why it keeps losing ----------
export type LossReason = "no_featured" | "not_in_offers" | "above" | "at_min" | "fbm_vs_fba" | "inactive" | "price_not_why";
export interface Why { code: LossReason; text: string }

/**
 * Why a SKU isn't winning, from data Rocco already has (no new reads): the competitive summary (state, our offer and
 * its fulfilment, the featured offer), the seller's min, and the listings snapshot status (first look). Most specific
 * first. Pure.
 */
export function lossReasons(o: {
  state: "won" | "shared" | "lost" | "none" | "unknown";
  price?: number; ownShip?: number; ownFba?: boolean; ownSeen?: boolean;
  winner?: { landed: number; fba: boolean };
  min?: number; listingStatus?: string;
}, fmt: (n: number) => string = (n) => n.toFixed(2)): Why[] {
  const out: Why[] = [];
  const st = String(o.listingStatus ?? "");
  if (st && /inactive|suppress|incomplete|closed|blocked/i.test(st)) out.push({ code: "inactive", text: `Listing is ${st.toLowerCase()} in Amazon's listings snapshot: it can't win the Buy Box until it's active` });
  if (o.state === "none") out.push({ code: "no_featured", text: "Amazon shows no featured offer (Buy Box) on this listing at all: usually every offer is priced above what Amazon thinks is competitive" });
  else if (o.ownSeen === false) out.push({ code: "not_in_offers", text: "Your offer isn't among the offers Amazon returned for this ASIN (its lowest-priced ones): it may be priced well above them, inactive, or not Buy Box eligible" });
  if (o.state === "won" || o.state === "unknown") return out;
  const w = o.winner;
  const ours = o.price != null ? r2(o.price + (o.ownShip ?? 0)) : undefined;
  if (w && ours != null && ours > w.landed + 0.005) {
    const gap = r2(ours - w.landed);
    if (o.min != null && o.price != null && o.price <= o.min + 0.005) out.push({ code: "at_min", text: `You're at your min price floor (${fmt(o.min)}); the featured offer is ${fmt(w.landed)}, ${fmt(gap)} below you` });
    else out.push({ code: "above", text: `Your price is ${fmt(gap)} above the featured offer (you ${fmt(ours)}, featured ${fmt(w.landed)})` });
  }
  if (w && w.fba && o.ownFba === false) out.push({ code: "fbm_vs_fba", text: "You ship it yourself (FBM) and the winner is FBA (Prime): Amazon favours Prime offers" });
  if (w && ours != null && ours <= w.landed + 0.005 && !out.some((x) => x.code === "inactive" || x.code === "fbm_vs_fba")) {
    out.push({ code: "price_not_why", text: "Your price already matches or beats the featured offer: Amazon is picking on something else (seller metrics, delivery speed, stock)" });
  }
  return out;
}
