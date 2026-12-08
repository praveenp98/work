/**
 * Rocco for arbitrage and wholesale sellers (Dec 3, 2026; docs/RESELLER.md). Pure logic, tested in lib/reseller.test.ts.
 * Works for both tiers (lib/tier.ts: "buybox" | "aged" | "sourcing"). Live calls are in lib/reseller-amazon.ts.
 *
 *  1. Buy Box job: active offers where someone else is the featured offer, the price to match inside the seller's
 *     own min/max, and one tap to set it (AMAZON_LISTINGS_PRICING_UPDATE, undoable).
 *  2. Aged stock: units past 180/270/365 days from Amazon's FBA Inventory Health, the surcharges Amazon estimates,
 *     and one tap to drop the price (never below min) or remove the units (AMAZON_FBA_REMOVAL_ORDERS_ADD).
 *  3. Sourcing check: ASIN + buy cost → Buy Box price, Amazon's fees at that price, profit, ROI, verdict.
 *  4. One line for the morning text.
 *
 * Shapes below were checked against DataDoe on Habit Nest (Dec 3, 2026): dry runs for every type, live READS for the
 * competitive summary, featured price estimate and fees estimate (fixtures/datadoe-*.json). Writes were dry-run only.
 */

export const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => { const x = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(x) ? x : 0; };
const numOrU = (v: unknown) => (v === null || v === undefined || String(v).trim() === "" ? undefined : num(v));
const short = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 70);

// ---------------------------------------------------------------- stock (FBA Inventory Health) ----------
/**
 * Columns of DataDoe's `amazon_fba_inventory_health` Rocco keeps for resellers. Exported inside the daily pull's
 * existing inventory export (lib/datadoe-sync PULLS), so they cost no extra tokens. "_" = not an Amazon report header.
 */
export const STOCK_COLS: Record<string, string> = {
  marketplace_seller_id: "_mid", condition: "_cond", your_price: "_yp", featuredoffer_price: "_fp", lowest_price_new_plus_shipping: "_lp",
  inv_age_91_to_180_days: "_a91", inv_age_181_to_270_days: "_a181", inv_age_271_to_365_days: "_a271", inv_age_366_to_455_days: "_a366", inv_age_456_plus_days: "_a456",
  estimated_storage_cost_next_month: "_stor", recommended_action: "_rec", recommended_sales_price: "_recp", recommended_removal_quantity: "_recq", currency: "_cur",
  estimated_ais_181_210_days: "_s1", estimated_ais_211_240_days: "_s2", estimated_ais_241_270_days: "_s3", estimated_ais_271_300_days: "_s4",
  estimated_ais_301_330_days: "_s5", estimated_ais_331_365_days: "_s6", estimated_ais_366_455_days: "_s7", estimated_ais_456_plus_days: "_s8",
};
const AIS = ["estimated_ais_181_210_days", "estimated_ais_211_240_days", "estimated_ais_241_270_days", "estimated_ais_271_300_days", "estimated_ais_301_330_days", "estimated_ais_331_365_days", "estimated_ais_366_455_days", "estimated_ais_456_plus_days"];

/** One SKU from the latest inventory health snapshot, compact (stored on the workspace). */
export interface StockRow {
  sku: string; asin: string; name: string;
  avail: number; t30: number; inbound: number; price?: number; featured?: number;
  /** Units by age: 91–180, 181–270, 271–365, 366+ days. */
  a91: number; a181: number; a271: number; a366: number;
  /** Amazon's estimates: aged-inventory surcharge (all buckets) and storage next month. */
  ais: number; storage: number;
  rec?: string; recPrice?: number; recRemoval?: number;
}

/** Inventory health export rows → newest snapshot per SKU (+ the seller's own Amazon seller id, for the Buy Box). */
export function parseStock(rows: Record<string, unknown>[]): { rows: StockRow[]; sellerId?: string } {
  const latest = new Map<string, Record<string, unknown>>();
  let sellerId: string | undefined;
  for (const r of rows) {
    const sku = String(r.sku ?? "").trim();
    if (!sku) continue;
    sellerId ??= String(r.marketplace_seller_id ?? r.amazon_selling_partner_id ?? "").trim() || undefined;
    const p = latest.get(sku);
    if (!p || String(r.date ?? "") > String(p.date ?? "")) latest.set(sku, r);
  }
  const out = [...latest.values()].map((r): StockRow => ({
    sku: String(r.sku), asin: String(r.child_asin ?? ""), name: short(r.product_name) || String(r.sku),
    avail: num(r.available), t30: num(r.units_shipped_t30), inbound: num(r.inbound_quantity),
    price: numOrU(r.your_price), featured: numOrU(r.featuredoffer_price),
    a91: num(r.inv_age_91_to_180_days), a181: num(r.inv_age_181_to_270_days), a271: num(r.inv_age_271_to_365_days),
    a366: num(r.inv_age_366_to_455_days) + num(r.inv_age_456_plus_days),
    ais: r2(AIS.reduce((t, c) => t + num(r[c]), 0)), storage: r2(num(r.estimated_storage_cost_next_month)),
    rec: String(r.recommended_action ?? "").trim() || undefined, recPrice: numOrU(r.recommended_sales_price) || undefined, recRemoval: numOrU(r.recommended_removal_quantity) || undefined,
  }));
  // Keep what matters (in stock, on the way, or aged), busiest first; the workspace holds at most 400.
  const keep = out.filter((s) => s.avail > 0 || s.inbound > 0 || s.a181 + s.a271 + s.a366 > 0).sort((a, b) => b.t30 - a.t30 || b.avail - a.avail).slice(0, 400);
  return { rows: keep, sellerId };
}

/** SKUs that run out within `days` at the last 30 days' pace (in stock now, selling). */
export function stockoutSoon(rows: StockRow[], days = 5): { sku: string; name: string; daysLeft: number; inbound: number }[] {
  return rows.filter((s) => s.avail > 0 && s.t30 > 0).map((s) => ({ sku: s.sku, name: s.name, daysLeft: Math.floor(s.avail / (s.t30 / 30)), inbound: s.inbound }))
    .filter((s) => s.daysLeft <= days).sort((a, b) => a.daysLeft - b.daysLeft);
}

// ---------------------------------------------------------------- aged stock ----------
export interface AgedItem {
  sku: string; asin: string; name: string; avail: number; price?: number;
  /** Units past 180 / 270 / 365 days, and 91–180 (next to cross). */
  over180: number; over270: number; over365: number; next: number;
  /** Amazon's estimated aged-inventory surcharge + storage next month. */
  fees: number; ais: number; storage: number;
  /** Amazon's own suggestion from the report (e.g. "Create removal order", "Create Outlet deal"). */
  rec?: string; recPrice?: number;
  /** Units Rocco suggests removing: Amazon's number, else every unit past 180 days (never more than available). */
  removeQty: number;
}

/** Aged stock with fees coming, most fees first. Pure. */
export function agedPlan(rows: StockRow[]): { items: AgedItem[]; units: number; fees: number; next: number } {
  const items = rows.map((s): AgedItem => {
    const over180 = s.a181 + s.a271 + s.a366;
    return {
      sku: s.sku, asin: s.asin, name: s.name, avail: s.avail, price: s.price, over180, over270: s.a271 + s.a366, over365: s.a366, next: s.a91,
      ais: s.ais, storage: s.storage, fees: r2(s.ais + (over180 > 0 ? s.storage : 0)), rec: s.rec, recPrice: s.recPrice,
      removeQty: Math.max(0, Math.min(s.avail, s.recRemoval && s.recRemoval > 0 ? s.recRemoval : over180)),
    };
  }).filter((a) => a.over180 > 0).sort((a, b) => b.fees - a.fees || b.over180 - a.over180);
  return { items, units: items.reduce((t, a) => t + a.over180, 0), fees: r2(items.reduce((t, a) => t + a.fees, 0)), next: rows.reduce((t, s) => t + s.a91, 0) };
}

/** Aged price drop: `pct` off today's price, never below the seller's minimum. Null when there's no room. */
export function dropPrice(price: number | undefined, min: number | undefined, pct = 0.1): { price: number; capped: boolean } | null {
  if (!price || price <= 0 || min == null) return null;
  const want = r2(price * (1 - pct));
  const p = Math.max(want, r2(min));
  if (p >= price) return null;
  return { price: p, capped: p > want };
}

// ---------------------------------------------------------------- competitive summary ----------
/** One offer on a listing. landed = listing price + shipping (what the shopper pays). share = featured glance-view %. */
export interface Offer { sellerId: string; listing: number; ship: number; landed: number; fba: boolean; share?: number }
export interface Competitive { asin: string; featured: Offer[]; offers: Offer[]; competitivePrice?: number; error?: string }

/** Amazon's own seller id on its US retail offers (same as the US marketplace id). */
export const AMAZON_RETAIL = "ATVPDKIKX0DER";

const amt = (x: unknown) => num((x as { amount?: unknown } | undefined)?.amount);
function offerOf(o: Record<string, unknown>, share?: number): Offer {
  const ships = Array.isArray(o.shippingOptions) ? (o.shippingOptions as Record<string, unknown>[]) : [];
  const ship = amt((ships.find((s) => s.shippingOptionType === "DEFAULT") ?? ships[0])?.price);
  const listing = amt(o.listingPrice);
  return { sellerId: String(o.sellerId ?? ""), listing, ship, landed: r2(listing + ship), fba: /AFN/i.test(String(o.fulfillmentType ?? "")), ...(share !== undefined ? { share: r2(share) } : {}) };
}

/**
 * AMAZON_LISTINGS_COMPETITIVE_SUMMARY_FIND result → per ASIN. Real shape (live read, Dec 3, 2026):
 *   { success: [{ index, asin, response: { asin, marketplaceId,
 *       featuredBuyingOptions: [{ buyingOptionType: "New", segmentedFeaturedOffers: [{ sellerId, fulfillmentType: "AFN"|"MFN",
 *         listingPrice: { amount, currencyCode }, shippingOptions: [{ shippingOptionType: "DEFAULT", price: { amount } }],
 *         featuredOfferSegments: [{ customerMembership: "PRIME"|"NON_PRIME"|"DEFAULT", segmentDetails: { glanceViewWeightPercentage } }] }] }],
 *       lowestPricedOffers: [{ lowestPricedOffersInput: { itemCondition: "New", offerType: "Consumer" }, offers: [{ sellerId, fulfillmentType, listingPrice, shippingOptions, condition }] }],
 *       referencePrices: [{ name: "CompetitivePrice"|"WasPrice", price: { amount } }], similarItems } }],
 *     error: [] }
 * Request: { competitiveSummaries: [{ asin }] } (≤ 60; DataDoe adds includedData). No sales rank in it.
 * featuredBuyingOptions is [] when Amazon shows no featured offer at all.
 */
export function parseCompetitive(result: unknown): Map<string, Competitive> {
  const out = new Map<string, Competitive>();
  const r = (result ?? {}) as { success?: unknown[]; error?: unknown[] };
  for (const s of (r.success ?? []) as Record<string, unknown>[]) {
    const res = (s.response ?? {}) as Record<string, unknown>;
    const asin = String(s.asin ?? res.asin ?? "");
    if (!asin) continue;
    const featured: Offer[] = [];
    for (const fb of (res.featuredBuyingOptions ?? []) as Record<string, unknown>[]) {
      if (!/^new$/i.test(String(fb.buyingOptionType ?? "New"))) continue;
      for (const so of (fb.segmentedFeaturedOffers ?? []) as Record<string, unknown>[]) {
        const segs = (so.featuredOfferSegments ?? []) as { segmentDetails?: { glanceViewWeightPercentage?: unknown } }[];
        featured.push(offerOf(so, segs.reduce((t, g) => t + num(g.segmentDetails?.glanceViewWeightPercentage), 0)));
      }
    }
    const offers: Offer[] = [];
    for (const lp of (res.lowestPricedOffers ?? []) as Record<string, unknown>[]) {
      const input = (lp.lowestPricedOffersInput ?? {}) as { itemCondition?: string };
      if (input.itemCondition && !/^new$/i.test(input.itemCondition)) continue;
      for (const o of (lp.offers ?? []) as Record<string, unknown>[]) offers.push(offerOf(o));
    }
    const refs = (res.referencePrices ?? []) as { name?: string; price?: unknown }[];
    const cp = refs.find((x) => x.name === "CompetitivePrice");
    out.set(asin, { asin, featured, offers, ...(cp ? { competitivePrice: amt(cp.price) } : {}) });
  }
  for (const e of (r.error ?? []) as Record<string, unknown>[]) {
    const asin = String(e.asin ?? (e.request as { asin?: string } | undefined)?.asin ?? "");
    if (asin && !out.has(asin)) out.set(asin, { asin, featured: [], offers: [], error: String(e.message ?? e.error ?? JSON.stringify(e)).slice(0, 160) });
  }
  return out;
}

export type BoxState = "won" | "shared" | "lost" | "none" | "unknown";

/**
 * Who holds the Buy Box. Amazon rotates the featured offer by shopper segment (Prime / non-Prime / default), each with a
 * share of page views; `ours` = the share where the seller's own offer is featured. won ≥ 95%, shared > 0, lost = 0,
 * none = Amazon shows no featured offer at all (often: every price is above what Amazon thinks is competitive).
 */
export function boxState(c: Competitive | undefined, sellerId: string | undefined): { state: BoxState; ours: number; winner?: Offer; own?: Offer } {
  if (!c || c.error) return { state: "unknown", ours: 0 };
  const own = sellerId ? [...c.featured, ...c.offers].filter((o) => o.sellerId === sellerId).sort((a, b) => a.landed - b.landed)[0] : undefined;
  if (!c.featured.length) return { state: "none", ours: 0, own };
  if (!sellerId) return { state: "unknown", ours: 0, winner: c.featured[0] };
  const total = c.featured.reduce((t, o) => t + (o.share ?? 0), 0) || 100;
  const ours = r2((c.featured.filter((o) => o.sellerId === sellerId).reduce((t, o) => t + (o.share ?? 0), 0) / total) * 100);
  const winner = c.featured.filter((o) => o.sellerId !== sellerId).sort((a, b) => (b.share ?? 0) - (a.share ?? 0))[0];
  return { state: ours >= 95 ? "won" : ours > 0 ? "shared" : "lost", ours, winner, own };
}

// ---------------------------------------------------------------- fees + break-even ----------
export interface FeeQuote { total: number; referral: number; price: number }

/**
 * AMAZON_LISTINGS_FEES_ESTIMATE result → per identifier. Real shape (live read): { success: [{ index, identifierType,
 * identifier, status: "Success", totalFeesEstimate: { amount }, feeDetails: [{ feeType: "ReferralFee"|"FBAFees"|…, finalFee: { amount } }] }], error: [] }.
 * Request: { feesEstimates: [{ identifierType: "ASIN"|"SKU", identifier, isFBA, currency, listingPriceValue, shippingPriceValue }] }.
 * Works for any ASIN (checked on one the account doesn't sell). `prices` = the listing price asked, per identifier.
 */
export function parseFees(result: unknown, prices: Record<string, number>): Map<string, FeeQuote> {
  const out = new Map<string, FeeQuote>();
  for (const s of (((result ?? {}) as { success?: unknown[] }).success ?? []) as Record<string, unknown>[]) {
    const id = String(s.identifier ?? "");
    if (!id || (s.status && !/success/i.test(String(s.status)))) continue;
    const det = (s.feeDetails ?? []) as { feeType?: string; finalFee?: unknown; feeAmount?: unknown }[];
    const ref = det.find((d) => d.feeType === "ReferralFee");
    out.set(id, { total: amt(s.totalFeesEstimate), referral: ref ? amt(ref.finalFee ?? ref.feeAmount) : 0, price: prices[id] ?? 0 });
  }
  return out;
}

/**
 * The lowest price that doesn't lose money: cost + fees(price) = price. Amazon's referral fee is a % of the price and
 * the FBA fee is fixed per unit, so from one quote: rate = referral ÷ price, fixed = total − referral,
 * break-even = (cost + fixed) ÷ (1 − rate), rounded up to the cent.
 */
export function breakEven(cost: number, q: FeeQuote): number | null {
  if (!(cost > 0) || !(q.price > 0)) return null;
  const rate = q.referral / q.price, fixed = q.total - q.referral;
  if (rate >= 0.9) return null;
  return Math.ceil(((cost + fixed) / (1 - rate)) * 100) / 100;
}

// ---------------------------------------------------------------- price rules + match ----------
/** The seller's own limits per SKU. Prices are what the shopper sees on Amazon (listing price). */
export interface PriceRule { min?: number; max?: number; cost?: number; at: string }

/** Minimum Rocco may go to: the seller's own min, else break-even (only when the cost is known). */
export function minOf(rule: PriceRule | undefined, be?: number | null): { min?: number; source: "set" | "breakeven" | "none" } {
  if (rule?.min != null && rule.min > 0) return { min: rule.min, source: "set" };
  if (be != null && be > 0) return { min: be, source: "breakeven" };
  return { source: "none" };
}

/** Clean min/max/cost input from the table. Returns the rule or a plain-English problem. */
export function checkRule(x: { min?: unknown; max?: unknown; cost?: unknown }, now = new Date()): { ok: true; rule: PriceRule } | { ok: false; error: string } {
  const v = (y: unknown) => (y === "" || y == null ? undefined : Number(y));
  const min = v(x.min), max = v(x.max), cost = v(x.cost);
  for (const [k, n] of [["Minimum", min], ["Maximum", max], ["Cost", cost]] as const) if (n !== undefined && (!Number.isFinite(n) || n <= 0 || n > 100_000)) return { ok: false, error: `${k} must be a price above 0.` };
  if (min !== undefined && max !== undefined && min > max) return { ok: false, error: "Minimum is above the maximum." };
  return { ok: true, rule: { ...(min !== undefined ? { min: r2(min) } : {}), ...(max !== undefined ? { max: r2(max) } : {}), ...(cost !== undefined ? { cost: r2(cost) } : {}), at: now.toISOString() } };
}

export interface Match { ok: boolean; price?: number; why: string; capped?: "min" | "max" }

/**
 * Price to win back the Buy Box: the featured offer's landed price (minus our own shipping, 0 on FBA), or a cent
 * under it with `beat`, clamped to [min, max]. Never below min, never above max, never a raise, never without a min.
 */
export function matchPrice(o: { current?: number; featuredLanded?: number; ownShip?: number; min?: number; max?: number; beat?: boolean }): Match {
  if (o.min == null || !(o.min > 0)) return { ok: false, why: "Set your minimum price first" };
  if (!o.featuredLanded || !(o.featuredLanded > 0)) return { ok: false, why: "No featured offer price to match" };
  if (!o.current || !(o.current > 0)) return { ok: false, why: "Your current price isn't known yet" };
  if (o.max != null && o.min > o.max) return { ok: false, why: "Your minimum is above your maximum" };
  const target = r2(o.featuredLanded - (o.ownShip ?? 0) - (o.beat ? 0.01 : 0));
  let price = target, capped: Match["capped"];
  if (price < o.min) { price = r2(o.min); capped = "min"; }
  if (o.max != null && price > o.max) { price = r2(o.max); capped = "max"; }
  if (price >= o.current) {
    return { ok: false, why: capped === "min" ? `The featured price is below your minimum (${o.min.toFixed(2)}): matching would cost you money` : "You're already at or below the featured price: price isn't why you lost it (often fulfilment or seller metrics)" };
  }
  return { ok: true, price, why: capped === "min" ? `Stops at your minimum ${o.min.toFixed(2)} (featured is ${o.featuredLanded.toFixed(2)})` : o.beat ? "A cent under the featured offer" : "Matches the featured offer", ...(capped ? { capped } : {}) };
}

/**
 * Last check before a price leaves Rocco. Every price change needs the seller's tap (approved = true) and a minimum;
 * the price must sit inside [min, max] and not cut more than half the current price in one go.
 */
export function checkPriceWrite(o: { approved?: boolean; price?: number; current?: number; min?: number; max?: number }): string | null {
  if (o.approved !== true) return "Tap the button to approve this price. Rocco never changes a price on its own.";
  if (o.min == null || !(o.min > 0)) return "Set your minimum price first.";
  if (!o.price || !Number.isFinite(o.price) || o.price <= 0) return "That price looks wrong.";
  if (o.price < o.min - 0.001) return `That's below your minimum (${o.min.toFixed(2)}).`;
  if (o.max != null && o.price > o.max + 0.001) return `That's above your maximum (${o.max.toFixed(2)}).`;
  if (o.current && Math.abs(o.price - o.current) < 0.005) return "That's already your price.";
  if (o.current && o.price < o.current * 0.5) return "That's more than half off in one go. Change it in Seller Central if you mean it.";
  return null;
}

/** AMAZON_LISTINGS_PRICING_UPDATE details (dry run, Dec 3): { changes: [{ sku, price }] }. min/max/currency fields are rejected. */
export const priceBody = (sku: string, price: number) => ({ changes: [{ sku, price: r2(price) }] });

// ---------------------------------------------------------------- removal orders ----------
export type Disposition = "return" | "dispose" | "liquidate";
export const DISPOSITIONS: Record<Disposition, string> = { return: "Send back to me", dispose: "Dispose (Amazon destroys or recycles them)", liquidate: "Liquidate (Amazon sells them off for a small payout)" };
export interface ReturnAddress { name: string; addressLine1: string; addressLine2?: string; city: string; stateOrRegion: string; postalCode: string; countryCode: string; phone: string }

/** Amazon's removal order id: letters and digits, at most 10 (longer ids or "-" / "_" were rejected in dry runs). */
export function removalId(seed = Date.now(), rnd = Math.random()): string {
  return `R${seed.toString(36).slice(-6)}${Math.floor(rnd * 36 ** 3).toString(36).padStart(3, "0")}`.toUpperCase().slice(0, 10);
}

/**
 * AMAZON_FBA_REMOVAL_ORDERS_ADD details (dry runs, Dec 3): { removalOrders: [{ merchantRemovalOrderId (≤10 letters/digits),
 * removalDisposition: "return" | "dispose" | "liquidate", items: [{ sku, sellableQuantity, unsellableQuantity }],
 * + for "return": contactPhoneNumber, address: { name, addressLine1, addressLine2?, city, stateOrRegion, postalCode, countryCode } }] }.
 */
export function removalBody(o: { id: string; sku: string; qty: number; disposition: Disposition; address?: ReturnAddress }) {
  const order: Record<string, unknown> = { merchantRemovalOrderId: o.id, removalDisposition: o.disposition, items: [{ sku: o.sku, sellableQuantity: Math.floor(o.qty), unsellableQuantity: 0 }] };
  if (o.disposition === "return" && o.address) {
    const a = o.address;
    order.contactPhoneNumber = a.phone.replace(/[^\d+]/g, "").slice(0, 20);
    order.address = { name: a.name, addressLine1: a.addressLine1, ...(a.addressLine2 ? { addressLine2: a.addressLine2 } : {}), city: a.city, stateOrRegion: a.stateOrRegion, postalCode: a.postalCode, countryCode: a.countryCode };
  }
  return { removalOrders: [order] };
}

/** Removal needs the seller's confirmation, a sensible quantity, and an address to send units back to. */
export function checkRemoval(o: { confirmed?: boolean; qty?: number; avail: number; disposition?: string; hasAddress: boolean }): string | null {
  if (o.confirmed !== true) return "Confirm the removal first. It can't be undone once Amazon starts it.";
  if (!o.disposition || !(o.disposition in DISPOSITIONS)) return "Choose what happens to the units.";
  if (!o.qty || !Number.isInteger(o.qty) || o.qty < 1) return "Choose how many units.";
  if (o.qty > o.avail) return `Only ${o.avail} unit${o.avail === 1 ? "" : "s"} available to remove.`;
  if (o.disposition === "return" && !o.hasAddress) return "Add the address you ship from first (it's where Amazon sends them back).";
  return null;
}

// ---------------------------------------------------------------- Buy Box job ----------
export interface BuyBoxItem {
  sku: string; asin: string; name: string; state: BoxState; ours: number;
  /** Our own offer's price now (from the summary, else the snapshot). */
  price?: number; ownShip: number;
  /** Our own offer in the summary: FBA or not; ownSeen false = our seller id isn't among the offers Amazon returned. */
  ownFba?: boolean; ownSeen?: boolean;
  winner?: Offer; amazonSells?: boolean;
  /** Break-even from cost + Amazon fees at the featured price, when the cost is known. */
  breakEven?: number;
  /** Why we don't hold it (boxCause), in plain words. */
  cause?: string;
}

/**
 * Why the Buy Box isn't ours. Price is only one of Amazon's inputs: fulfilment (FBA / Prime), seller metrics and
 * stock count too. Rocco says which one it most likely is, so the seller doesn't cut the price when price isn't why.
 */
export function boxCause(i: Pick<BuyBoxItem, "state" | "ours" | "price" | "ownShip" | "ownFba" | "ownSeen" | "winner" | "amazonSells">): string | undefined {
  if (i.state === "won") return undefined;
  if (i.state === "none") return "No offer has the Buy Box: Amazon suppressed it, usually because every price is high against prices elsewhere. A lower price can bring it back.";
  if (i.state === "unknown") return "Couldn't read the offers on this product. Check again later.";
  if (i.ownSeen === false) return "Your offer isn't among the offers Amazon shows: it's out of stock, inactive or suppressed. Check it in Seller Central → Inventory.";
  const w = i.winner;
  if (w?.sellerId === AMAZON_RETAIL || (i.amazonSells && !w)) return "Amazon itself holds the Buy Box. Matching its price rarely wins it back and starts a race to the bottom.";
  const gap = w && i.price !== undefined ? r2(i.price + (i.ownShip ?? 0) - w.landed) : undefined;
  const lead = i.state === "shared" ? `You hold it ${Math.round(i.ours)}% of the time. ` : "";
  if (w?.fba && i.ownFba === false) return `${lead}The winner ships with FBA (Prime) and you ship yourself: Amazon favours Prime offers, so ${gap !== undefined && gap > 0 ? "price alone may not win it back" : "price isn't the reason"}.`;
  if (gap !== undefined && gap > 0.009) return `${lead}Price: you're ${gap.toFixed(2)} above the winning offer (price + shipping).`;
  if (gap !== undefined) return `${lead}Not price: you're at or below the winning offer. Usually seller metrics (feedback, order defects, late shipments) or the winner having more stock.`;
  return lead ? lead.trim() : undefined;
}

/** Up to `cap` SKUs to check: in stock, likely lost first (snapshot says our price ≠ featured), then by units sold. */
export function buyBoxCandidates(rows: StockRow[], cap = 20): StockRow[] {
  const suspect = (s: StockRow) => s.featured === undefined || (s.price !== undefined && Math.abs(s.price - s.featured) > 0.005);
  const seen = new Set<string>();
  return rows.filter((s) => s.avail > 0 && /^[A-Z0-9]{10}$/.test(s.asin))
    .sort((a, b) => Number(suspect(b)) - Number(suspect(a)) || b.t30 - a.t30 || b.avail - a.avail)
    .filter((s) => (seen.has(s.sku) ? false : (seen.add(s.sku), true))).slice(0, cap);
}

/** Summary rows → Buy Box items, lost and shared first. */
export function buyBoxItems(rows: StockRow[], comp: Map<string, Competitive>, sellerId?: string): BuyBoxItem[] {
  const order: Record<BoxState, number> = { lost: 0, shared: 1, none: 2, unknown: 3, won: 4 };
  return rows.map((s): BuyBoxItem => {
    const c = comp.get(s.asin);
    const b = boxState(c, sellerId);
    const amazonSells = !!c && [...c.featured, ...c.offers].some((o) => o.sellerId === AMAZON_RETAIL);
    return { sku: s.sku, asin: s.asin, name: s.name, state: b.state, ours: b.ours, price: b.own?.listing ?? s.price, ownShip: b.own?.ship ?? 0, ...(b.own ? { ownFba: b.own.fba, ownSeen: true } : sellerId && c && !c.error ? { ownSeen: false } : {}), ...(b.winner ? { winner: b.winner } : {}), ...(amazonSells ? { amazonSells } : {}) };
  }).map((i) => { const cause = boxCause(i); return cause ? { ...i, cause } : i; }).sort((a, b) => order[a.state] - order[b.state]);
}

// ---------------------------------------------------------------- state on the workspace ----------
export interface ResellerState {
  /** min / max / cost per SKU, per Amazon account. */
  rules?: Record<string, Record<string, PriceRule>>;
  /** Latest FBA Inventory Health snapshot per account (daily pull, or a manual refresh). */
  stock?: Record<string, { at: string; sellerId?: string; rows: StockRow[] }>;
  /** Last Buy Box check per account (cached ~6h). */
  buybox?: Record<string, { at: string; items: BuyBoxItem[]; checked: number; error?: string }>;
  /** Own price per SKU over time, per account (live Buy Box checks + Rocco's own writes), for repricer detection (lib/repricer.ts). */
  history?: import("./repricer").PriceHistory;
  /** "I use a repricer" per account: the Buy Box card is read-only for every SKU. */
  repricer?: Record<string, boolean>;
}
export const BUYBOX_TTL_H = 6;
export const fresh = (at: string | undefined, hours: number, now = new Date()) => !!at && now.getTime() - new Date(at).getTime() < hours * 3_600_000;

/** One line for the morning text, or null when there's nothing: "3 Buy Boxes lost · 2 SKUs out in 5 days · 40 units aging into fees". */
export function resellerLine(st: ResellerState | undefined, account: string, now = new Date()): string | null {
  const stock = st?.stock?.[account];
  const bb = st?.buybox?.[account];
  const parts: string[] = [];
  if (bb && fresh(bb.at, 26, now)) {
    const lost = bb.items.filter((i) => i.state === "lost").length;
    if (lost) parts.push(`${lost} Buy Box${lost === 1 ? "" : "es"} lost`);
  }
  if (stock && fresh(stock.at, 48, now)) {
    const out = stockoutSoon(stock.rows, 5).length;
    if (out) parts.push(`${out} SKU${out === 1 ? "" : "s"} out in 5 days`);
    const aged = agedPlan(stock.rows).units;
    if (aged) parts.push(`${aged} unit${aged === 1 ? "" : "s"} aging into fees`);
  }
  return parts.length ? parts.join(" · ") : null;
}

// ---------------------------------------------------------------- sourcing ROI ----------
export const SOURCING_CAP = 50;
export interface SourcingInput { asin: string; cost: number; prep: number; ship: number }

/** Pasted text or CSV → rows of ASIN, buy cost, prep per unit, inbound shipping per unit. Header lines are skipped. */
export function parseSourcing(text: string): { items: SourcingInput[]; errors: string[]; dropped: number } {
  const items: SourcingInput[] = [], errors: string[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  String(text ?? "").split(/\r?\n/).forEach((line, i) => {
    const cells = line.split(/[,\t;]|\s{2,}|\s(?=[$\d])/).map((c) => c.trim().replace(/^"|"$/g, "")).filter(Boolean);
    if (!cells.length) return;
    const asin = cells[0].toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(asin)) { if (i > 0 || !/asin/i.test(line)) errors.push(`Line ${i + 1}: "${cells[0].slice(0, 20)}" isn't an ASIN.`); return; }
    const n = (k: number) => { const v = cells[k] === undefined ? 0 : Number(cells[k].replace(/[$,]/g, "")); return Number.isFinite(v) && v >= 0 ? v : NaN; };
    const cost = n(1), prep = n(2), ship = n(3);
    if (!(cost > 0)) { errors.push(`Line ${i + 1}: ${asin} needs a buy cost.`); return; }
    if ([prep, ship].some(Number.isNaN)) { errors.push(`Line ${i + 1}: ${asin} has a prep or shipping cost that isn't a number.`); return; }
    if (seen.has(asin)) return;
    if (items.length >= SOURCING_CAP) { dropped++; return; }
    seen.add(asin);
    items.push({ asin, cost: r2(cost), prep: r2(prep), ship: r2(ship) });
  });
  return { items, errors: errors.slice(0, 10), dropped };
}

/** The price a new FBA offer would likely sell at: the featured offer (biggest share), else the lowest new offer. */
export function sellPrice(c: Competitive | undefined): { price: number; source: "buybox" | "lowest" } | null {
  if (!c) return null;
  const f = [...c.featured].sort((a, b) => (b.share ?? 0) - (a.share ?? 0))[0];
  if (f && f.landed > 0) return { price: f.landed, source: "buybox" };
  const l = [...c.offers].sort((a, b) => a.landed - b.landed)[0];
  return l && l.landed > 0 ? { price: l.landed, source: "lowest" } : null;
}

/** Verdict thresholds (shown in the UI as the assumptions). */
export const VERDICT = { buyRoi: 0.3, buyProfit: 3, skipRoi: 0.1 } as const;
export type Verdict = "buy" | "thin" | "skip";

export interface SourcingResult extends SourcingInput {
  sell?: number; source?: "buybox" | "lowest"; fees?: number; profit?: number; margin?: number; roi?: number;
  verdict: Verdict; why: string; offers: number; amazonSells: boolean;
}

/** Profit per unit = sell price − Amazon fees (referral + FBA) − buy cost − prep − inbound shipping. ROI = profit ÷ money in. */
export function roiOf(x: SourcingInput, sell: number, fees: number): { profit: number; margin: number; roi: number; verdict: Verdict; why: string } {
  const spend = x.cost + x.prep + x.ship;
  const profit = r2(sell - fees - spend);
  const margin = sell > 0 ? profit / sell : 0, roi = spend > 0 ? profit / spend : 0;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const verdict: Verdict = profit <= 0 || roi < VERDICT.skipRoi ? "skip" : roi >= VERDICT.buyRoi && profit >= VERDICT.buyProfit ? "buy" : "thin";
  const why = verdict === "buy" ? `${pct(roi)} ROI, ${profit.toFixed(2)} a unit` : verdict === "thin" ? (roi < VERDICT.buyRoi ? `Only ${pct(roi)} ROI` : `Only ${profit.toFixed(2)} a unit`) : profit <= 0 ? `Loses ${Math.abs(profit).toFixed(2)} a unit` : `${pct(roi)} ROI is too thin`;
  return { profit, margin: r2(margin), roi: r2(roi), verdict, why };
}

/** Put the summary and fee quotes together for each pasted row. */
export function sourcingResults(items: SourcingInput[], comp: Map<string, Competitive>, fees: Map<string, FeeQuote>): SourcingResult[] {
  return items.map((x): SourcingResult => {
    const c = comp.get(x.asin);
    const amazonSells = !!c && [...c.featured, ...c.offers].some((o) => o.sellerId === AMAZON_RETAIL);
    const offers = c ? new Set(c.offers.map((o) => `${o.sellerId}|${o.fba}`)).size : 0;
    const sp = sellPrice(c);
    if (!c || c.error) return { ...x, verdict: "skip", why: c?.error ? `Amazon couldn't price it: ${c.error}` : "Amazon returned nothing for this ASIN", offers, amazonSells };
    if (!sp) return { ...x, verdict: "skip", why: "No new offer for sale right now, so no price to sell at", offers, amazonSells };
    const q = fees.get(x.asin);
    if (!q) return { ...x, sell: sp.price, source: sp.source, verdict: "skip", why: "Amazon didn't return fees for this ASIN (it may be restricted or not sellable via FBA)", offers, amazonSells };
    const r = roiOf(x, sp.price, q.total);
    return { ...x, sell: sp.price, source: sp.source, fees: q.total, ...r, why: amazonSells ? `${r.why} · Amazon sells this itself` : r.why, offers, amazonSells };
  });
}

/** CSV of the results (one row per ASIN). */
export function sourcingCsv(rows: SourcingResult[]): string {
  const esc = (v: unknown) => { const s = v === undefined ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ["asin", "buy_cost", "prep", "inbound_ship", "sell_price", "price_source", "amazon_fees", "profit_per_unit", "margin_pct", "roi_pct", "verdict", "why", "new_offers", "amazon_sells"];
  return [head.join(","), ...rows.map((r) => [r.asin, r.cost, r.prep, r.ship, r.sell, r.source, r.fees, r.profit, r.margin === undefined ? "" : Math.round(r.margin * 100), r.roi === undefined ? "" : Math.round(r.roi * 100), r.verdict, r.why, r.offers, r.amazonSells ? "yes" : "no"].map(esc).join(","))].join("\n");
}


// ---------------------------------------------------------------- free public sourcing check ----------
/** /free/sourcing-roi-check (no login): ≤ 10 lines a check, 5 checks a day per IP, 200 a day for the whole site. */
export const PUBLIC_SOURCING = { lines: 10, perIpDay: 5, globalDay: 200 } as const;

/** Pasted text → at most PUBLIC_SOURCING.lines rows (same parser as the in-app check). */
export function publicSourcingInput(text: string): { items: SourcingInput[]; errors: string[]; dropped: number } {
  const p = parseSourcing(String(text ?? "").slice(0, 5_000));
  return { items: p.items.slice(0, PUBLIC_SOURCING.lines), errors: p.errors.slice(0, 5), dropped: p.dropped + Math.max(0, p.items.length - PUBLIC_SOURCING.lines) };
}
