import { randomBytes } from "node:crypto";
import { LAUNCH } from "./launch";
import { complianceIssues } from "./listing-compliance";
import { fmtDate, marketOf, upcoming, type Market } from "./season";
import type { JobKind } from "./jobs";

/**
 * Launch kit (docs/PLAN-3-PRODUCTS.md §2, docs/LAUNCH-KIT-PRODUCT.md): for a product that isn't on Amazon yet.
 * The listing copy, images and A+ page come from the image studio (link mode with no ASIN, "Write it for me");
 * this file adds the two pages around them, both pure and tested:
 *  - ninetyDayPlan: what happens from launch day to day 90, dated, each step mapped to the Rocco job that does it.
 *    Launch ads are the same shapes lib/launch.ts builds (auto + Amazon's suggested keywords as exact, top few broad);
 *    the coupon timing follows lib/promos.ts (live ~5 days before a gifting/sale date); season from lib/season.ts.
 *  - beforeYouShip: the checklist people miss (barcode, Brand Registry, category approval, listing text, FBA prep).
 * Nothing here talks to Amazon. Amazon program facts are kept general and true ("if eligible", "Seller Central shows").
 */

export type KitArea = "listing" | "ads" | "promo" | "reviews" | "season" | "check" | "stock";
export interface KitStep {
  day: number;
  date: string;
  area: KitArea;
  title: string;
  detail: string;
  /** The Rocco job that does or proposes this once Amazon is connected (lib/jobs.ts). */
  job?: JobKind;
  /** true: Rocco makes it after the seller's yes. false: a step the seller does in Seller Central. */
  rocco: boolean;
}

export interface KitInput {
  market?: string;
  /** YYYY-MM-DD. Missing or unreadable: today. */
  launchDate?: string;
  price?: number;
  category?: string;
  hasBrandRegistry?: boolean;
}

const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const atDay = (start: Date, n: number) => ymd(new Date(start.getTime() + n * DAY));
const validDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) ? s : undefined);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY);

export const KIT_DAYS = 90;

/** The launch date as a UTC midnight date (today when missing). */
export function launchDay(input: Pick<KitInput, "launchDate">, now = new Date()): Date {
  const d = validDate(input.launchDate) ?? ymd(now);
  return new Date(`${d}T00:00:00Z`);
}

export function ninetyDayPlan(input: KitInput, now = new Date()): KitStep[] {
  const market: Market = marketOf(input.market);
  const start = launchDay(input, now);
  const br = input.hasBrandRegistry === true;
  const price = Number(input.price) > 0 ? Number(input.price) : undefined;
  const half = Math.round(LAUNCH.budget / 2);
  const step = (day: number, s: Omit<KitStep, "day" | "date">): KitStep => ({ day, date: atDay(start, day), ...s });
  const out: KitStep[] = [
    step(0, { area: "listing", rocco: true, job: "listings", title: "Your listing goes live with the kit", detail: "Title, bullets and search terms from your kit go on the listing, one tap each, with Undo. Your listing images and A+ page follow from the image studio." }),
    step(0, { area: "ads", rocco: true, job: "new_campaign", title: "Launch campaign 1: automatic", detail: `Amazon finds the searches and products that fit. About $${half}/day to start (half of a $${LAUNCH.budget}/day launch budget; you set the total).` }),
    step(0, { area: "ads", rocco: true, job: "new_campaign", title: "Launch campaign 2: Amazon's suggested keywords", detail: `Up to ${LAUNCH.exact} of Amazon's suggested keywords for your product as exact match at Amazon's suggested bid (never above $${LAUNCH.maxBid.toFixed(2)}), the top ${LAUNCH.broad} also as broad to find new searches. The other half of the budget.` }),
    step(0, { area: "promo", rocco: false, job: "coupon", title: "Launch coupon, if your product is eligible", detail: `A 10–15% coupon helps the first buyers pick a product with no reviews yet${price ? ` (about $${(price * 0.1).toFixed(2)}–$${(price * 0.15).toFixed(2)} off $${price.toFixed(2)})` : ""}. Seller Central → Advertising → Coupons shows whether your ASIN can have one and the fee before you submit.` }),
    br
      ? step(0, { area: "reviews", rocco: false, title: "Enroll in Amazon Vine if eligible", detail: "Vine sends free units to trusted reviewers for honest reviews. It needs Brand Registry and Amazon charges an enrollment fee; Seller Central → Advertising → Vine shows if your product qualifies and the fee." })
      : step(0, { area: "reviews", rocco: false, title: "Apply for Brand Registry", detail: "Brand Registry unlocks A+ content, Sponsored Brands ads, Brand Analytics and Amazon Vine. It needs a registered or pending trademark; apply at brandservices.amazon.com." }),
    step(7, { area: "check", rocco: true, job: "negatives", title: "Week 1: block the searches that waste money", detail: "Rocco reads the first week of searches and proposes the ones that spent money with no sale, to block as negatives. Nothing changes without your yes." }),
    step(10, { area: "reviews", rocco: false, title: "Ask buyers for a review the allowed way", detail: "Use the Request a Review button on each order in Seller Central (it's open for a window after delivery). Never offer anything in return for a review: Amazon bans it." }),
    step(14, { area: "ads", rocco: true, job: "new_campaign", title: "Week 2: move winners into their own campaign", detail: "Searches that already sold get their own exact campaign so you control their bid; Rocco proposes them from your own sales data." }),
    step(14, { area: "check", rocco: true, job: "negatives", title: "Week 2: block again", detail: "A second sweep of searches that spent with no sale." }),
    step(28, { area: "ads", rocco: true, job: "bids_down", title: "Week 4: bids that pay for themselves", detail: "Bids move toward your target ACoS (each change capped at ±20%), lowest-value searches first." }),
    step(28, { area: "ads", rocco: true, job: "budget_up", title: "Week 4: budget where it sells", detail: "Campaigns that keep running out of budget while selling get more; the rest stay put." }),
    step(30, { area: "stock", rocco: true, job: "restock", title: "Day 30: restock check", detail: "With a month of real sales, Rocco works out days of cover and when to send the next shipment so the listing never goes out of stock in its first months." }),
    step(30, { area: "listing", rocco: true, job: "listings", title: "Day 30: first listing check from real searches", detail: "Once Search Query Performance has your product's searches, Rocco compares them with your title and bullets and suggests changes, with Undo." }),
    step(56, { area: "ads", rocco: true, job: "bids_up", title: "Week 8: push what works", detail: "Raise bids on searches that sell under your target, harvest new winners again, keep blocking waste." }),
    step(84, { area: "check", rocco: true, title: "Week 12: launch review", detail: "What sold, what each campaign did, reviews so far, and the plan for the next three months. From here the monthly listing and ads jobs take over." }),
  ];
  // The first gifting or sale moment inside the 90 days: coupon live ~5 days before (lib/promos.ts rule), ads ready a week before.
  const end = atDay(start, KIT_DAYS);
  const ev = upcoming(market, start, KIT_DAYS).find((e) => (e.kind === "gifting" || e.kind === "peak") && daysBetween(e.start, ymd(start)) >= 3 && e.start <= end);
  if (ev) {
    const d = daysBetween(ev.start, ymd(start));
    out.push(step(Math.max(1, d - 7), { area: "season", rocco: true, job: "budget_up", title: `Get ready for ${ev.name} (${fmtDate(ev.start)})`, detail: `Shoppers start searching before the day. Rocco raises budgets on what sells in the week before and lowers them after.${ev.expected ? " Amazon confirms the exact dates closer to the time." : ""}` }));
    out.push(step(Math.max(1, d - 5), { area: "season", rocco: false, job: "coupon", title: `Coupon for ${ev.name}`, detail: `${ev.kind === "peak" ? "15–20%" : "10–15%"} off, live ${fmtDate(atDay(start, Math.max(1, d - 5)))} to ${fmtDate(ev.end)}, so the badge shows while shoppers buy. Seller Central → Advertising → Coupons.` }));
  }
  const order: KitArea[] = ["listing", "ads", "promo", "reviews", "season", "stock", "check"];
  return out.sort((a, b) => a.day - b.day || order.indexOf(a.area) - order.indexOf(b.area));
}

export type CheckStatus = "done" | "todo" | "warn" | "block";
export interface ShipCheck { id: string; status: CheckStatus; title: string; detail: string }

export interface ShipInput {
  category?: string;
  market?: string;
  hasGtin?: boolean;
  hasBrandRegistry?: boolean;
  /** The listing text (title, bullets, search terms) to run through the listing text check. */
  claims?: string;
  /** Shipping to Amazon's warehouses (FBA). Default true. */
  fba?: boolean;
}

/** Categories where Amazon may ask for approval before you can list (checked in Seller Central per product). */
const GATED = /\b(grocery|food|gourmet|snack|beverage|drink|coffee|tea|beauty|cosmetic|skin ?care|topical|supplement|vitamin|health|personal care|medical|jewel|watch|toy|baby|automotive|car part|collectible|coin|music|video|dvd|pesticide|pet food|wine|alcohol)\b/i;
const CHILD = /\b(toy|kid|child|children|baby|infant|toddler|nursery|crib|stroller)\b/i;
const BATTERY = /\b(batter(y|ies)|lithium|li-?ion|power ?bank|rechargeable|aerosol|flammable|perfume|nail polish)\b/i;
const INGEST = /\b(supplement|vitamin|food|snack|beverage|drink|coffee|tea|gummy|gummies|skin ?care|cosmetic|topical|lotion|cream|serum)\b/i;

export function beforeYouShip(input: ShipInput): ShipCheck[] {
  const cat = String(input.category ?? "");
  const market = marketOf(input.market);
  const out: ShipCheck[] = [];
  out.push(input.hasGtin
    ? { id: "gtin", status: "done", title: "Barcode (UPC/EAN)", detail: "Each product variation has its own barcode. Buy them from GS1; resold numbers can be rejected." }
    : { id: "gtin", status: "todo", title: "Get a barcode (UPC/EAN) for each variation", detail: "Buy barcodes from GS1 for your country. If your product truly has none, you can ask Amazon for a GTIN exemption in Seller Central." });
  out.push(input.hasBrandRegistry
    ? { id: "brand", status: "done", title: "Brand Registry", detail: "A+ content, Sponsored Brands, Brand Analytics and Vine are open to you." }
    : { id: "brand", status: "todo", title: "Brand Registry", detail: "Needs a registered or pending trademark. Without it there's no A+ page, Sponsored Brands or Brand Analytics, and other sellers can edit your listing more easily." });
  out.push(GATED.test(cat)
    ? { id: "category", status: "warn", title: "Check if your category needs Amazon's approval", detail: `"${cat}" is a category where Amazon may ask for approval (invoices, safety documents or testing). In Seller Central → Catalog → Add products, search your product type: it says if you need approval and what to send.` }
    : { id: "category", status: "todo", title: "Check your category can be listed", detail: "In Seller Central → Catalog → Add products, search your product type. Some categories and brands need Amazon's approval first; it tells you before you list." });
  if (CHILD.test(cat)) out.push(market === "US"
    ? { id: "children", status: "warn", title: "Children's product rules", detail: "Products for children 12 and under sold in the US need third-party testing and a Children's Product Certificate (CPSC). Amazon can ask for it before or after you list." }
    : { id: "children", status: "warn", title: "Children's product rules", detail: "Toys and children's products need safety testing and markings for your marketplace (e.g. CE/UKCA in Europe and the UK). Amazon can ask for the documents." });
  if (BATTERY.test(cat)) out.push({ id: "hazmat", status: "warn", title: "Dangerous goods review", detail: "Products with batteries, aerosols or flammable liquids go through Amazon's dangerous goods (hazmat) review. Have the safety data sheet ready; FBA can't receive the stock until it's cleared." });
  if (INGEST.test(cat)) out.push({ id: "ingest", status: "warn", title: "Safety and label documents", detail: "Food, supplements and skin products can need ingredient lists, label photos or test results. Make sure the label matches the listing exactly." });
  const text = String(input.claims ?? "").trim();
  if (text) {
    const issues = complianceIssues(text);
    if (!issues.length) out.push({ id: "text", status: "done", title: "Listing text check", detail: "Your title, bullets and search terms passed Rocco's check (no disease claims, links, prices, emoji or unprovable \"#1\")." });
    for (const i of issues) out.push({ id: `text:${i.rule}`, status: i.level === "block" ? "block" : "warn", title: `Listing text: "${i.match}"`, detail: i.why });
  } else out.push({ id: "text", status: "todo", title: "Listing text check", detail: "Write or paste your listing copy in the kit; Rocco checks it for claims Amazon removes." });
  if (input.fba !== false) {
    out.push({ id: "labels", status: "todo", title: "Unit labels", detail: "Every unit needs a barcode Amazon can scan: an Amazon FNSKU label, unless Amazon lets you use the manufacturer barcode for your product. Seller Central tells you which when you create the shipment." });
    out.push({ id: "prep", status: "todo", title: "Packaging and prep", detail: "Follow Amazon's packaging and prep rules for your product (bagging, bubble wrap, box limits). Seller Central shows the prep each product needs when you send inventory." });
  }
  const rank: Record<CheckStatus, number> = { block: 0, warn: 1, todo: 2, done: 3 };
  return out.sort((a, b) => rank[a.status] - rank[b.status]);
}

// ---------------------------------------------------------------- saved kits (ws.launchKits)

export interface LaunchKit {
  id: string;
  at: string;
  name: string;
  /** One line about the product, as the seller wrote it. */
  what: string;
  market: string;
  launchDate?: string;
  price?: number;
  category?: string;
  hasGtin?: boolean;
  hasBrandRegistry?: boolean;
  /** The copy the seller picked (from "Write it for me" or typed). */
  copy?: { title?: string; bullets?: string[]; searchTerms?: string };
  /** Image studio link-mode sku (`link-NEW…`) whose images belong to this kit. */
  studioSku?: string;
  /** The live listing this kit was matched to after connecting Amazon. */
  live?: { account: string; sku: string; asin?: string; at: string };
}

export const MAX_KITS = 20;
const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** A kit from what the seller typed (every field trimmed and capped). */
export function newKit(b: Record<string, unknown>, now = new Date()): LaunchKit | string {
  const name = clean(b.name, 120);
  if (!name) return "Give your product a name.";
  const price = Number(b.price);
  const bullets = Array.isArray(b.bullets) ? b.bullets : String(b.bullets ?? "").split(/\n+/);
  const copy = { title: clean(b.title, 200) || undefined, bullets: bullets.map((x) => clean(x, 500)).filter(Boolean).slice(0, 5), searchTerms: clean(b.searchTerms, 500) || undefined };
  return {
    id: randomBytes(6).toString("hex"),
    at: now.toISOString(),
    name,
    what: clean(b.what, 400),
    market: marketOf(String(b.market ?? "US")),
    launchDate: validDate(String(b.launchDate ?? "")),
    price: price > 0 && price < 100_000 ? Math.round(price * 100) / 100 : undefined,
    category: clean(b.category, 80) || undefined,
    hasGtin: b.hasGtin === true,
    hasBrandRegistry: b.hasBrandRegistry === true,
    copy: copy.title || copy.bullets.length || copy.searchTerms ? copy : undefined,
    studioSku: /^link-[A-Z0-9]{6,12}$/.test(String(b.studioSku ?? "")) ? String(b.studioSku) : undefined,
  };
}

/** The listing text to check: title, bullets and search terms joined. */
export const kitText = (k: Pick<LaunchKit, "copy">) => [k.copy?.title, ...(k.copy?.bullets ?? []), k.copy?.searchTerms].filter(Boolean).join("\n");

const WORDS = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
const STOP = new Set(["the", "and", "for", "with", "pack", "set", "inch", "inches", "new", "your", "from", "pcs", "piece", "pieces", "count"]);

/** How alike two product titles are (shared words / words in the shorter), 0..1. */
export function titleMatch(a: string, b: string): number {
  const x = WORDS(a), y = WORDS(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n / Math.min(x.size, y.size);
}

/** The live product a kit belongs to once Amazon is connected: the best title match ≥ 0.6, newest products first on ties. */
export function matchKit<T extends { sku: string; asin?: string; title?: string }>(kit: Pick<LaunchKit, "name" | "copy" | "live">, products: T[]): T | null {
  if (kit.live) return products.find((p) => p.sku === kit.live!.sku) ?? null;
  let best: T | null = null, score = 0;
  for (const p of products) {
    const s = Math.max(titleMatch(kit.name, p.title ?? ""), kit.copy?.title ? titleMatch(kit.copy.title, p.title ?? "") : 0);
    if (s > score) { best = p; score = s; }
  }
  return score >= 0.6 ? best : null;
}
