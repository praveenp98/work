/**
 * Payments: Dodo Payments (merchant of record for individuals; revenue verifiable on TrustMRR).
 * Two subscription products, "Hire Rocco": yearly $2,790 (DODO_PRODUCT_ID_ANNUAL) and monthly $279
 * (DODO_PRODUCT_ID_MONTHLY), see lib/pricing.ts. DODO_PRODUCT_ID (the older quarterly product) is the fallback for both.
 * - Checkout: Dodo static payment link for the chosen plan, tagged with the workspace.
 * - Unlock: Dodo license keys, checked with the public /licenses/validate endpoint.
 * - Count: unique paying customers via the Dodo API (DODO_API_KEY, server only). Rocco never changes the Dodo price.
 */
import { cleanCode } from "./partners";
import { stateFor, type PlanId, type PriceState } from "./pricing";
import { SITE } from "./site";
import { AGENCY, agencyBand, cleanLogSeats, cleanSeats, type AgencyBand } from "./tier";

export const DODO_MODE: "live" | "test" = process.env.DODO_MODE === "test" ? "test" : "live";
const API_BASE = DODO_MODE === "test" ? "https://test.dodopayments.com" : "https://live.dodopayments.com";
const CHECKOUT_BASE = DODO_MODE === "test" ? "https://test.checkout.dodopayments.com" : "https://checkout.dodopayments.com";

/** The single live product (created Nov 17, 2026). Env overrides for test mode. */
/** The original one-time "Hire Rocco" product (Nov 17). Its buyers keep lifetime access and count as hires. */
export const LEGACY_PRODUCT_ID = "pdt_0Ns7dcv01gDgTlIQC1O1b";
/** Older subscription product (quarterly): the fallback until the yearly and monthly products are set. */
export const PRODUCT_ID = process.env.DODO_PRODUCT_ID || (DODO_MODE === "live" ? LEGACY_PRODUCT_ID : undefined);
const validId = (v?: string) => (v && /^pdt_[A-Za-z0-9]+$/.test(v) ? v : undefined);
function validIdOf(v?: string) { return v && /^pdt_[A-Za-z0-9]+$/.test(v) ? v : undefined; }
/** The Dodo product for a plan (yearly is the default everywhere). */
// No fallback to the old $99/quarterly products: a missing plan product means checkout is off, never the wrong price.
export const productFor = (plan: PlanId = "annual") => validId(plan === "monthly" ? process.env.DODO_PRODUCT_ID_MONTHLY : process.env.DODO_PRODUCT_ID_ANNUAL);
/**
 * Rocco Reseller (Dec 3, 2026; lib/tier.ts): $990/yr (DODO_PRODUCT_ID_RESELLER_ANNUAL) or $99/mo
 * (DODO_PRODUCT_ID_RESELLER_MONTHLY). Unset = reseller checkout is off and its buttons say "coming soon".
 */
export type ResellerPlan = "reseller_annual" | "reseller_monthly";
/**
 * Rocco Agency (Dec 3, 2026; lib/tier.ts AGENCY): per Amazon account, one Dodo product per price band and billing
 * period, DODO_PRODUCT_ID_AGENCY_{10,25,50}_{ANNUAL,MONTHLY}. The checkout quantity = accounts. Unset = /agency says
 * "opening soon" and shows no checkout button.
 */
export type AgencyPlan = "agency_annual" | "agency_monthly";
/**
 * Dec 21, 2026 (lib/tier.ts LISTINGS / LOGS / LAUNCH_KIT): Rocco Listings DODO_PRODUCT_ID_LISTINGS_{ANNUAL,MONTHLY},
 * Rocco Logs DODO_PRODUCT_ID_LOGS_{ANNUAL,MONTHLY} (per account: quantity = accounts, min 5, Checkout Session like agency),
 * Launch kit DODO_PRODUCT_ID_LAUNCH_KIT (one time). Unset = that button says "opening soon", never a broken link.
 */
export type ListingsPlan = "listings_annual" | "listings_monthly";
export type LogsPlan = "logs_annual" | "logs_monthly";
export type CheckoutPlan = PlanId | ResellerPlan | AgencyPlan | ListingsPlan | LogsPlan | "extra";
export const isListingsPlan = (p?: string): p is ListingsPlan => p === "listings_annual" || p === "listings_monthly";
export const isLogsPlan = (p?: string): p is LogsPlan => p === "logs_annual" || p === "logs_monthly";
const listingsEnv = (monthly: boolean) => process.env[monthly ? "DODO_PRODUCT_ID_LISTINGS_MONTHLY" : "DODO_PRODUCT_ID_LISTINGS_ANNUAL"];
const logsEnv = (monthly: boolean) => process.env[monthly ? "DODO_PRODUCT_ID_LOGS_MONTHLY" : "DODO_PRODUCT_ID_LOGS_ANNUAL"];
export const listingsProductFor = (plan: ListingsPlan = "listings_annual") => validIdOf(listingsEnv(plan === "listings_monthly"));
export const logsProductFor = (plan: LogsPlan = "logs_annual") => validIdOf(logsEnv(plan === "logs_monthly"));
export const listingsOn = () => !!listingsProductFor("listings_annual") && !!listingsProductFor("listings_monthly");
export const logsOn = () => !!logsProductFor("logs_annual") && !!logsProductFor("logs_monthly");
const newPlanProducts = () => [listingsEnv(false), listingsEnv(true), logsEnv(false), logsEnv(true)].filter(Boolean) as string[];
/** Launch kit, one time (lib/billing.ts adds one makeover credit per payment). */
export const launchKitProduct = () => validIdOf(process.env.DODO_PRODUCT_ID_LAUNCH_KIT);
export const isAgencyPlan = (p?: string): p is AgencyPlan => p === "agency_annual" || p === "agency_monthly";
const agencyEnv = (band: AgencyBand, monthly: boolean) => process.env[`DODO_PRODUCT_ID_AGENCY_${band}_${monthly ? "MONTHLY" : "ANNUAL"}`];
/** The Dodo product for `seats` accounts on an agency plan (that price band's product). */
export const agencyProductFor = (plan: AgencyPlan, seats: number) => validId(agencyEnv(agencyBand(seats).min, plan === "agency_monthly"));
export const agencyProducts = () => AGENCY.bands.flatMap((b) => [agencyEnv(b.min, false), agencyEnv(b.min, true)]).filter(Boolean) as string[];
/** Is agency checkout switched on (all six products set)? */
export const agencyOn = () => AGENCY.bands.every((b) => !!validId(agencyEnv(b.min, false)) && !!validId(agencyEnv(b.min, true)));
export const isResellerPlan = (p?: string): p is ResellerPlan => p === "reseller_annual" || p === "reseller_monthly";
export const resellerProductFor = (plan: ResellerPlan = "reseller_annual") => validId(plan === "reseller_monthly" ? process.env.DODO_PRODUCT_ID_RESELLER_MONTHLY : process.env.DODO_PRODUCT_ID_RESELLER_ANNUAL);
export const resellerProducts = () => [process.env.DODO_PRODUCT_ID_RESELLER_ANNUAL, process.env.DODO_PRODUCT_ID_RESELLER_MONTHLY].filter(Boolean) as string[];
/** Is reseller checkout switched on (both products set)? */
export const resellerOn = () => !!resellerProductFor("reseller_annual") && !!resellerProductFor("reseller_monthly");
/** What a Dodo product id buys: tier (full or reseller) and billing period. Null = not one of the current plans. */
export function planOfProduct(product?: string | null): { tier: "full" | "reseller" | "agency" | "listings" | "logs"; plan: PlanId; band?: AgencyBand } | null {
  if (!product) return null;
  if (product === listingsEnv(false)) return { tier: "listings", plan: "annual" };
  if (product === listingsEnv(true)) return { tier: "listings", plan: "monthly" };
  if (product === logsEnv(false)) return { tier: "logs", plan: "annual" };
  if (product === logsEnv(true)) return { tier: "logs", plan: "monthly" };
  for (const b of AGENCY.bands) {
    if (product === agencyEnv(b.min, false)) return { tier: "agency", plan: "annual", band: b.min };
    if (product === agencyEnv(b.min, true)) return { tier: "agency", plan: "monthly", band: b.min };
  }
  if (product === process.env.DODO_PRODUCT_ID_ANNUAL) return { tier: "full", plan: "annual" };
  if (product === process.env.DODO_PRODUCT_ID_MONTHLY) return { tier: "full", plan: "monthly" };
  if (product === process.env.DODO_PRODUCT_ID_RESELLER_ANNUAL) return { tier: "reseller", plan: "annual" };
  if (product === process.env.DODO_PRODUCT_ID_RESELLER_MONTHLY) return { tier: "reseller", plan: "monthly" };
  return null;
}
/** Every product whose payments count as hiring Rocco. */
/** Only the current plans unlock Rocco (a new purchase of an old product must not grant a year). */
export const ourProducts = () => [process.env.DODO_PRODUCT_ID_ANNUAL, process.env.DODO_PRODUCT_ID_MONTHLY, ...resellerProducts(), ...agencyProducts(), ...newPlanProducts()].filter(Boolean) as string[];
/** Old products: still counted as past hires (the paying-customer count), never as new access. */
export const pastProducts = () => [PRODUCT_ID, LEGACY_PRODUCT_ID].filter(Boolean) as string[];

/** Rocco Listings "extra listing" subscription ($2/listing/month, quantity = listings). Never grants access. */
export const extraListingProduct = () => validId(process.env.DODO_PRODUCT_ID_EXTRA_LISTING);
/** Checkout for `n` more listings on the calendar (Checkout Session for the exact quantity, like Agency seats). */
export function extraListingsUrl(ref: string, n: number, email?: string): string | null {
  const product = extraListingProduct();
  if (!product) return null;
  const qty = Math.max(1, Math.min(500, Math.floor(Number(n) || 1)));
  const q = new URLSearchParams({ quantity: String(qty), redirect_url: `${SITE.url}/welcome`, metadata_ref: ref, metadata_kind: "extra_listings", metadata_qty: String(qty) });
  if (email) q.set("email", email);
  return `${SITE.url}/api/checkout/agency?product=${encodeURIComponent(product)}&${q.toString()}`;
}

/** "Extra Amazon account" subscription (+$49/mo each). Unset = extra accounts are by email. */
export const extraProduct = () => validId(process.env.DODO_PRODUCT_ID_EXTRA_ACCOUNT);

/** Checkout for one launch kit, tagged with the workspace (lib/billing.ts adds the credit). Null when the product isn't set. */
export function launchKitUrl(ref: string, redirect?: string): string | null {
  const product = launchKitProduct();
  if (!product) return null;
  const q = new URLSearchParams({ quantity: "1", redirect_url: redirect ?? `${SITE.url}/thanks`, metadata_ref: ref, metadata_kind: "launch_kit" });
  return `${CHECKOUT_BASE}/buy/${product}?${q.toString()}`;
}

/** $10 extra brand video (one-time, lib/sb-ads.ts). Unset = no extras beyond the 2 a month. */
export const extraVideoProduct = () => validId(process.env.DODO_PRODUCT_ID_EXTRA_VIDEO);
/** Checkout for one extra brand video, tagged with the workspace so the webhook adds the credit (lib/billing.ts). */
export function extraVideoUrl(ref: string, redirect?: string): string | null {
  const product = extraVideoProduct();
  if (!product) return null;
  const q = new URLSearchParams({ quantity: "1", redirect_url: redirect ?? `${SITE.url}/thanks`, metadata_ref: ref, metadata_kind: "extra_video" });
  return `${CHECKOUT_BASE}/buy/${product}?${q.toString()}`;
}

/** The tactics library (docs/TACTICS.md): DODO_PRODUCT_ID_TACTICS_{ANNUAL,MONTHLY}. Unset = the page keeps the waitlist. */
export type TacticsPlan = "annual" | "monthly";
export const tacticsProductFor = (plan: TacticsPlan) => validId(plan === "monthly" ? process.env.DODO_PRODUCT_ID_TACTICS_MONTHLY : process.env.DODO_PRODUCT_ID_TACTICS_ANNUAL);
export const tacticsOn = () => !!tacticsProductFor("annual") && !!tacticsProductFor("monthly");
/** Which library plan a Dodo product is, or null. */
export const tacticsPlanOf = (product?: string | null): TacticsPlan | null => (!product ? null : product === tacticsProductFor("annual") ? "annual" : product === tacticsProductFor("monthly") ? "monthly" : null);
/** Checkout for the library, tagged with the workspace it opens for (lib/billing.ts syncTactics). */
export function tacticsUrl(o: { ref: string; plan: TacticsPlan; email?: string; partner?: string }): string | null {
  const product = tacticsProductFor(o.plan);
  if (!product) return null;
  const q = new URLSearchParams({ quantity: "1", redirect_url: `${SITE.url}/tactics/welcome`, metadata_ref: o.ref, metadata_kind: "tactics", metadata_plan: o.plan });
  if (o.email) q.set("email", o.email);
  const partner = cleanCode(o.partner);
  if (partner) q.set("metadata_partner", partner);
  return `${CHECKOUT_BASE}/buy/${product}?${q.toString()}`;
}

/** $19 listing makeover (one-time, lib/makeover.ts). Unset = buying more makeovers is "coming soon". */
export const makeoverProduct = () => validId(process.env.DODO_PRODUCT_ID_MAKEOVER);
/** Checkout for one makeover, tagged with the workspace so the webhook adds the credit (lib/billing.ts). */
export function makeoverUrl(ref: string, redirect?: string): string | null {
  const product = makeoverProduct();
  if (!product) return null;
  const q = new URLSearchParams({ quantity: "1", redirect_url: redirect ?? `${SITE.url}/thanks`, metadata_ref: ref, metadata_kind: "makeover" });
  return `${CHECKOUT_BASE}/buy/${product}?${q.toString()}`;
}

/**
 * Static Dodo payment link. `quantity` is 1 for every plan except Rocco Agency, where it is the number of Amazon
 * accounts (at least AGENCY.minSeats) and also picks the price band's product.
 */
/** `addon`: an agency team adding accounts. quantity = accounts added (≥ 1); the band comes from `total` (seats after). */
export function checkoutUrl(opts: { email?: string; ref?: string; partner?: string; redirect?: string; plan?: CheckoutPlan; quantity?: number; addon?: { total: number } } = {}): string | null {
  const agency = isAgencyPlan(opts.plan);
  const logs = isLogsPlan(opts.plan);
  const addon = agency && opts.addon ? opts.addon : undefined;
  const quantity = logs ? cleanLogSeats(opts.quantity) : !agency ? 1 : addon ? Math.max(1, Math.min(10_000, Math.floor(Number(opts.quantity) || 1))) : cleanSeats(opts.quantity);
  const product = opts.plan === "extra" ? extraProduct() : isResellerPlan(opts.plan) ? resellerProductFor(opts.plan) : isAgencyPlan(opts.plan) ? agencyProductFor(opts.plan, addon ? addon.total : quantity)
    : isListingsPlan(opts.plan) ? listingsProductFor(opts.plan) : isLogsPlan(opts.plan) ? logsProductFor(opts.plan) : productFor(opts.plan);
  if (!product) return null;
  const q = new URLSearchParams({ quantity: String(quantity), redirect_url: opts.redirect ?? `${SITE.url}/thanks` });
  if (opts.email) q.set("email", opts.email);
  if (opts.ref) q.set("metadata_ref", opts.ref);
  // The partner who sent this team (lib/partners.ts). Not "ref": that key is the workspace id (lib/billing.ts).
  const partner = cleanCode(opts.partner);
  if (partner) q.set("metadata_partner", partner);
  // The plan rides along so the checkout_started event (and Dodo's records) know which one was picked.
  // Reseller plans: metadata_plan stays monthly/annual (what every report reads); metadata_tier says which product.
  // Agency plans: metadata_tier=agency and metadata_seats (the accounts picked on /agency; billing reads the paid quantity).
  if (opts.plan && opts.plan !== "extra") q.set("metadata_plan", /_(annual|monthly)$/.test(opts.plan) ? (/monthly$/.test(opts.plan) ? "monthly" : "annual") : opts.plan);
  if (isResellerPlan(opts.plan)) q.set("metadata_tier", "reseller");
  if (isListingsPlan(opts.plan)) q.set("metadata_tier", "listings");
  if (logs) { q.set("metadata_tier", "logs"); q.set("metadata_seats", String(quantity)); }
  if (agency) { q.set("metadata_tier", "agency"); q.set("metadata_seats", String(quantity)); }
  if (addon) q.set("metadata_addon", "1");
  // Agency (quantity > 1): Dodo's docs don't confirm that static /buy links honour `quantity` for subscriptions, so
  // agency checkout goes through Rocco's /api/checkout/agency, which creates a Dodo Checkout Session with the exact
  // product_cart quantity and redirects there (Dec 3). Same query string, so metadata reaches the session the same way.
  if (agency || logs) return `${SITE.url}/api/checkout/agency?product=${encodeURIComponent(product)}&${q.toString()}`;
  return `${CHECKOUT_BASE}/buy/${product}?${q.toString()}`;
}

/** Server-only: a Dodo Checkout Session for an exact quantity (agency seats). Returns the hosted checkout URL. */
export async function createCheckoutSession(o: { product: string; quantity: number; email?: string; returnUrl: string; metadata: Record<string, string> }): Promise<string | null> {
  const key = process.env.DODO_API_KEY;
  if (!key || ![...ourProducts(), extraListingProduct()].includes(o.product)) return null;
  const res = await fetch(`${API_BASE}/checkouts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ product_cart: [{ product_id: o.product, quantity: o.quantity }], return_url: o.returnUrl, metadata: o.metadata, ...(o.email ? { customer: { email: o.email } } : {}) }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const d = (await res.json().catch(() => null)) as { checkout_url?: string } | null;
  return d?.checkout_url && /^https:\/\/[a-z.]*dodopayments\.com\//.test(d.checkout_url) ? d.checkout_url : null;
}

/** Server-only: validate a Rocco license key with Dodo. */
export async function validateLicenseKey(key: string): Promise<{ ok: boolean; error?: string; status: number }> {
  const k = key.trim();
  if (!k || k.length > 200) return { ok: false, error: "Paste the license key from your receipt email.", status: 400 };
  const res = await fetch(`${API_BASE}/licenses/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ license_key: k }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, error: "Couldn't reach the license server. Try again.", status: 502 };
  const data = (await res.json().catch(() => ({}))) as { valid?: boolean };
  if (res.ok && data.valid === true) return { ok: true, status: 200 };
  return { ok: false, error: "That key isn't valid (or has expired). Check your receipt email or contact us.", status: 200 };
}

interface DodoPayment { payment_id?: string; status?: string; created_at?: string; total_amount?: number; currency?: string; subscription_id?: string | null; customer?: { customer_id?: string } | null; metadata?: Record<string, string> | null; product_cart?: { product_id: string; quantity?: number }[] | null; refunds?: { status?: string }[] | null; disputes?: { dispute_status?: string; status?: string }[] | null }
export interface DodoSubscription { subscription_id: string; status?: string; product_id?: string; quantity?: number; next_billing_date?: string | null; created_at?: string; trial_period_days?: number; metadata?: Record<string, string> | null; customer?: { customer_id?: string } | null }

async function dodoGet<T>(path: string): Promise<T | null> {
  const key = process.env.DODO_API_KEY;
  if (!key) return null;
  const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json().catch(() => null)) as T | null) : null;
}
export const fetchSubscription = (id: string) => (/^[A-Za-z0-9_-]{6,80}$/.test(id) ? dodoGet<DodoSubscription>(`/subscriptions/${id}`) : Promise.resolve(null));
/** Latest succeeded payment of a subscription (when Dodo's return link only carries the subscription id). */
export async function latestPaymentOf(subscriptionId: string): Promise<DodoPayment | null> {
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(subscriptionId)) return null;
  const list = await dodoGet<{ items?: DodoPayment[] }>(`/payments?subscription_id=${subscriptionId}&status=succeeded&page_size=5`);
  return list?.items?.find((p) => p.subscription_id === subscriptionId && p.status === "succeeded") ?? null;
}
export const fetchPayment = (id: string) => (/^[A-Za-z0-9_-]{6,80}$/.test(id) ? dodoGet<DodoPayment>(`/payments/${id}`) : Promise.resolve(null));

/** Cancel a subscription (no further charges). Used by the "CANCEL" text and the trial reminder. */
export async function cancelSubscription(id: string): Promise<boolean> {
  const key = process.env.DODO_API_KEY;
  if (!key || !/^[A-Za-z0-9_-]{6,80}$/.test(id)) return false;
  const res = await fetch(`${API_BASE}/subscriptions/${id}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "cancelled" }),
  }).catch(() => null);
  return !!res?.ok;
}

/**
 * Server-only: look a payment up in Dodo (never trust a webhook body) and return the workspace it was bought for.
 * The ref comes from checkoutUrl({ ref }) → metadata_ref on the payment.
 */
export async function verifiedPurchase(paymentId: string): Promise<{ ref: string } | null> {
  const key = process.env.DODO_API_KEY;
  if (!key || !/^[A-Za-z0-9_-]{6,80}$/.test(paymentId)) return null;
  const res = await fetch(`${API_BASE}/payments/${paymentId}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" }).catch(() => null);
  if (!res?.ok) return null;
  const p = (await res.json().catch(() => null)) as (DodoPayment & { metadata?: Record<string, string> }) | null;
  if (!p || p.status !== "succeeded") return null;
  if (p.product_cart && !p.product_cart.some((c) => ourProducts().includes(c.product_id))) return null;
  const ref = p.metadata?.ref;
  return ref && /^[A-Za-z0-9-]{6,64}$/.test(ref) ? { ref } : null;
}

/**
 * Hires so far = unique customers with a succeeded payment for Rocco (a trial that converts, or a legacy one-time
 * purchase). Trials don't count until they're charged; yearly renewals don't count twice. Null without the API key.
 */
export async function countSales(): Promise<number | null> {
  const key = process.env.DODO_API_KEY;
  if (!key || !PRODUCT_ID) return null;
  const buyers = new Set<string>();
  let anon = 0;
  for (let page = 0; page < 50; page++) {
    const res = await fetch(`${API_BASE}/payments?page_size=100&page_number=${page}&status=succeeded`, {
      headers: { Authorization: `Bearer ${key}` }, cache: "no-store",
    }).catch(() => null);
    if (!res?.ok) return page === 0 ? null : buyers.size + anon;
    const items = ((await res.json().catch(() => ({}))) as { items?: DodoPayment[] }).items ?? [];
    for (const p of items) {
      if (p.status && p.status !== "succeeded") continue;
      if (p.product_cart?.some((c) => c.product_id === extraProduct())) continue; // extra accounts aren't new hires
      if (p.product_cart?.some((c) => tacticsPlanOf(c.product_id)) || p.metadata?.kind === "tactics") continue; // neither are library buyers
      const ours = p.subscription_id || !p.product_cart || p.product_cart.some((c) => [...ourProducts(), ...pastProducts()].includes(c.product_id));
      if (!ours) continue;
      const who = p.customer?.customer_id ?? p.subscription_id;
      if (who) buyers.add(who); else anon++;
    }
    if (items.length < 100) break;
  }
  return buyers.size + anon;
}

const g = globalThis as unknown as { __roccoPrice?: { at: number; state: PriceState } };

/** Current price + how many teams hired Rocco (cached 60s). The price itself is fixed (lib/pricing.ts). */
export async function getPriceState(opts: { fresh?: boolean } = {}): Promise<PriceState> {
  if (!opts.fresh && g.__roccoPrice && Date.now() - g.__roccoPrice.at < 60_000) return g.__roccoPrice.state;
  const sold = await countSales();
  const state = stateFor(sold ?? 0, sold !== null);
  g.__roccoPrice = { at: Date.now(), state };
  return state;
}
