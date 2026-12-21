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
  /** Stable id (for "done" ticks on a saved kit). */
  id: string;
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
  /** Profit per sale before ads, as a share of the price (0.4 = 40%). Optional; sets the break-even ACoS. */
  margin?: number;
}

const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const atDay = (start: Date, n: number) => ymd(new Date(start.getTime() + n * DAY));
const validDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) ? s : undefined);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY);
const money = (n: number) => `$${n.toFixed(2)}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;

export const KIT_DAYS = 90;

/**
 * Launch bids worked backwards from what a click can be worth (Praveen, Dec 21: "set bids assuming the conversion rate
 * industry standards then backwards, so I never put above $1 for a product that costs $35–40").
 *   bid ceiling = price × conversion rate × target ACoS
 * A brand-new listing with no reviews converts below the ~10% that Sponsored Products shoppers convert at on average,
 * so the launch assumes 7%. The launch target ACoS is 35% (you pay for being seen in the first month), or your
 * break-even ACoS (profit before ads) when that's lower; from day 31 the target is 25% (or 70% of break-even).
 * $38 × 7% × 35% = $0.93: one sale every ~14 clicks at 35% of the price in ad cost. Above the ceiling, even an
 * average-converting click loses money at launch. From day 14 Rocco's bid jobs use your real sales per click instead.
 */
export const BIDS = { launchCvr: 0.07, launchAcos: 0.35, steadyAcos: 0.25, auto: 0.8, broad: 0.7, product: 0.8, floor: 0.2, noPrice: 0.75 } as const;

export interface KitBids { price?: number; cvr: number; launchAcos: number; steadyAcos: number; breakEven?: number; ceiling: number; auto: number; broad: number; product: number; steadyCeiling: number; clicksPerSale: number; budget: number }

const r2 = (n: number) => Math.round(n * 100) / 100;
export function launchBids(input: Pick<KitInput, "price" | "margin">): KitBids {
  const price = Number(input.price) > 0 ? Number(input.price) : undefined;
  const m = Number(input.margin);
  const breakEven = m > 0 && m < 1 ? m : undefined;
  const launchAcos = breakEven ? Math.min(BIDS.launchAcos, breakEven) : BIDS.launchAcos;
  const steadyAcos = breakEven ? Math.min(BIDS.steadyAcos, r2(breakEven * 0.7)) : BIDS.steadyAcos;
  const raw = price ? price * BIDS.launchCvr * launchAcos : BIDS.noPrice;
  const ceiling = r2(Math.min(LAUNCH.maxBid, Math.max(BIDS.floor, raw)));
  const at = (k: number) => r2(Math.max(BIDS.floor, ceiling * k));
  const steadyCeiling = r2(Math.min(LAUNCH.maxBid, Math.max(BIDS.floor, price ? price * BIDS.launchCvr * steadyAcos : BIDS.noPrice * 0.75)));
  return { price, cvr: BIDS.launchCvr, launchAcos, steadyAcos, breakEven, ceiling, auto: at(BIDS.auto), broad: at(BIDS.broad), product: at(BIDS.product), steadyCeiling, clicksPerSale: Math.round(1 / BIDS.launchCvr), budget: LAUNCH.budget };
}

/** The launch date as a UTC midnight date (today when missing). */
export function launchDay(input: Pick<KitInput, "launchDate">, now = new Date()): Date {
  const d = validDate(input.launchDate) ?? ymd(now);
  return new Date(`${d}T00:00:00Z`);
}

/** The four stretches of the first 90 days (each step's phase comes from its day). */
export const PHASES = [
  { id: "launch", name: "Launch: get seen", from: 0, to: 14, goal: "Impressions and the first sales. Spend is allowed to run hot; the bid ceiling stops it running away." },
  { id: "learn", name: "Learn: keep what sells", from: 15, to: 30, goal: "Real data replaces guesses: winners get their own campaigns, waste gets blocked, bids follow sales per click." },
  { id: "grow", name: "Grow: widen the net", from: 31, to: 60, goal: "Target ACoS drops to your steady goal. New searches, competitor pages and your own brand searches." },
  { id: "profit", name: "Profit: tighten", from: 61, to: 90, goal: "Bids and budget go where it sells by placement and hour. Then the monthly jobs take over." },
] as const;
export type PhaseId = (typeof PHASES)[number]["id"];
export const phaseOf = (day: number) => PHASES.find((p) => day >= p.from && day <= p.to) ?? PHASES[PHASES.length - 1];

export function ninetyDayPlan(input: KitInput, now = new Date()): KitStep[] {
  const market: Market = marketOf(input.market);
  const start = launchDay(input, now);
  const br = input.hasBrandRegistry === true;
  const b = launchBids(input);
  const price = b.price;
  const half = Math.round(LAUNCH.budget / 2);
  const step = (id: string, day: number, s: Omit<KitStep, "id" | "day" | "date">): KitStep => ({ id, day, date: atDay(start, day), ...s });
  const ceilingWhy = price
    ? `${money(price)} × ${pct(b.cvr)} conversion (a new listing with no reviews) × ${pct(b.launchAcos)} launch ACoS${b.breakEven && b.breakEven <= BIDS.launchAcos ? " (your break-even)" : ""} = ${money(b.ceiling)}`
    : `add your price to the kit and Rocco works it out (price × ${pct(b.cvr)} conversion × ${pct(b.launchAcos)} ACoS); until then ${money(b.ceiling)}`;
  const out: KitStep[] = [
    step("listing-live", 0, { area: "listing", rocco: true, job: "listings", title: "Your listing goes live with the kit", detail: "Title, bullets and search terms from your kit go on the listing, one tap each, with Undo. Your listing images and A+ page follow from the image studio. Ads come after the listing is complete: ads on a half-finished page waste clicks." }),
    step("ceiling", 0, { area: "ads", rocco: true, job: "new_campaign", title: `Your bid ceiling: ${money(b.ceiling)} a click`, detail: `${ceilingWhy}. At that bid, one sale in every ~${b.clicksPerSale} clicks costs ${pct(b.launchAcos)} of the price, the most a launch should pay. Rocco never bids above it in the first 30 days, whatever Amazon suggests.` }),
    step("auto", 0, { area: "ads", rocco: true, job: "new_campaign", title: "Launch campaign 1: automatic", detail: `Amazon finds the searches and product pages that fit, at ${money(b.auto)} a click (80% of the ceiling: automatic matching is looser than your own keywords). About $${half}/day to start, half of a $${LAUNCH.budget}/day launch budget; you set the total.` }),
    step("exact", 0, { area: "ads", rocco: true, job: "new_campaign", title: "Launch campaign 2: Amazon's suggested keywords", detail: `Up to ${LAUNCH.exact} of Amazon's suggested keywords for your product as exact match at Amazon's suggested bid or ${money(b.ceiling)}, whichever is lower. The top ${LAUNCH.broad} also as broad match at ${money(b.broad)} to find searches you'd never think of. The other half of the budget.` }),
    step("coupon", 0, { area: "promo", rocco: false, job: "coupon", title: "Launch coupon, if your product is eligible", detail: `A 10–15% coupon helps the first buyers pick a product with no reviews yet${price ? ` (about ${money(price * 0.1)}–${money(price * 0.15)} off ${money(price)})` : ""}, and the badge lifts clicks on the same bid. Seller Central → Advertising → Coupons shows whether your ASIN can have one and the fee before you submit.` }),
    br
      ? step("vine", 0, { area: "reviews", rocco: false, title: "Enroll in Amazon Vine if eligible", detail: "Vine sends free units to trusted reviewers for honest reviews. It needs Brand Registry and Amazon charges an enrollment fee; Seller Central → Advertising → Vine shows if your product qualifies and the fee. The first few reviews are what lift a new listing's conversion rate." })
      : step("brand", 0, { area: "reviews", rocco: false, title: "Apply for Brand Registry", detail: "Brand Registry unlocks A+ content, Sponsored Brands ads, Brand Analytics, Search Query Performance and Amazon Vine. It needs a registered or pending trademark; apply at brandservices.amazon.com." }),
    step("impressions", 3, { area: "ads", rocco: true, job: "bids_up", title: "Day 3: keywords nobody saw", detail: `A keyword with no impressions after 3 days is bid too low for its search. Rocco proposes +20% on those, up to the ${money(b.ceiling)} ceiling and never past it. If one is still unseen at the ceiling, it's too competitive for a new listing today: it waits for reviews.` }),
    step("negatives-1", 7, { area: "check", rocco: true, job: "negatives", title: "Day 7: block the searches that waste money", detail: `Rocco reads the first week of searches and proposes blocking the ones that spent with no sale after about twice the clicks a sale takes (~${b.clicksPerSale * 2} clicks at ${pct(b.cvr)}). Fewer clicks than that is luck, not a verdict. Nothing changes without your yes.` }),
    step("reviews-ask", 10, { area: "reviews", rocco: false, title: "Day 10: ask buyers for a review the allowed way", detail: "Use the Request a Review button on each order in Seller Central (it opens 5 days after delivery and stays open for 30). Never offer anything in return for a review: Amazon bans it." }),
    step("harvest", 14, { area: "ads", rocco: true, job: "new_campaign", title: "Day 14: move winners into their own campaign", detail: "Searches that already sold get their own exact-match campaign so you control their bid, and are blocked in the automatic campaign so they don't compete with themselves. Rocco proposes them from your own sales." }),
    step("real-cvr", 14, { area: "ads", rocco: true, job: "bids_down", title: "Day 14: bids follow your real numbers", detail: `From here each bid is worked out from that keyword's own sales per click × your target ACoS, each change capped at ±20%, instead of the ${pct(b.cvr)} launch guess. Keywords converting better than ${pct(b.cvr)} earn more room; ones converting worse come down.` }),
    step("competitors", 21, { area: "ads", rocco: true, job: "new_campaign", title: "Day 21: competitor pages where you're cheaper", detail: `Rocco checks the product pages your ads already show on, plus any competitors you paste, and proposes a product-targeting campaign only on pages where your price is at least 5% lower, at ${money(b.product)} a click. Pause is the undo.` }),
    step("coupon-check", 21, { area: "promo", rocco: false, job: "coupon", title: "Day 21: keep or end the launch coupon", detail: "With a handful of reviews in, a coupon matters less. Keep it if sales with it pay for the discount; otherwise let it end and keep the money for ads." }),
    step("negatives-2", 28, { area: "check", rocco: true, job: "negatives", title: "Day 28: block again, with a month of data", detail: "A second sweep: searches that spent with no sale, and product pages your ads showed on that never sold." }),
    step("steady", 30, { area: "ads", rocco: true, job: "bids_down", title: `Day 30: from launch ACoS to your steady target (${pct(b.steadyAcos)})`, detail: `The launch target of ${pct(b.launchAcos)} ends. Bids move toward ${pct(b.steadyAcos)}${b.breakEven ? ` (70% of your ${pct(b.breakEven)} break-even)` : ""}, lowest-value searches first, at most 20% a change, so sales don't fall off a cliff. Campaigns that run out of budget while selling get more.` }),
    step("restock", 30, { area: "stock", rocco: true, job: "restock", title: "Day 30: restock check", detail: "With a month of real sales, Rocco works out days of cover and when to send the next shipment. Running out in the first months costs the ranking your launch paid for." }),
    step("listing-check", 30, { area: "listing", rocco: true, job: "listings", title: "Day 30: first listing check from real searches", detail: "Once Search Query Performance has your product's searches, Rocco compares them with your title and bullets and suggests changes, with Undo. From here the listing calendar re-plans it every month." }),
    ...(br ? [step("defense", 35, { area: "ads", rocco: true, job: "defense", title: "Day 35: keep competitors off your own page", detail: "Competitors bid on your product page to steal shoppers who are already there. Rocco proposes a small campaign targeting your own page at a low bid, so the ad slot under your listing shows you. Judged on its own ACoS after two weeks." })] : []),
    step("placement", 45, { area: "ads", rocco: true, job: "placement", title: "Day 45: pay more where it sells", detail: "Top of search, rest of search and product pages convert differently. With six weeks of data, Rocco proposes raising the placement that sells under your target and leaves the rest." }),
    step("push", 56, { area: "ads", rocco: true, job: "bids_up", title: "Day 56: push what works", detail: `Raise bids on searches that sell under your ${pct(b.steadyAcos)} target, harvest new winners again, keep blocking waste.` }),
    step("rank", 60, { area: "ads", rocco: true, job: "rank", title: br ? "Day 60: searches to rank for" : "Day 60: Amazon's keywords you haven't tried", detail: br ? "Brand Analytics' popular searches that fit your product and you don't bid on yet, plus Amazon's suggested keywords still untested, in one exact campaign. Undo pauses it." : "Amazon's suggested keywords for your product that none of your campaigns bid on yet, in one exact campaign. With Brand Registry, Brand Analytics' popular searches join them." }),
    step("daypart", 75, { area: "ads", rocco: true, job: "daypart", title: "Day 75: the days and hours that sell", detail: "With ten weeks of sales by weekday, Rocco proposes an Amazon budget rule that adds budget on the days (and hours) that sell. The base budget doesn't change, and Undo removes the rule." }),
    step("review", 84, { area: "check", rocco: true, title: "Day 84: launch review", detail: "What sold, what each campaign cost per sale, reviews so far, and the plan for the next three months. From day 90 the monthly listing calendar and daily ad jobs take over." }),
  ];
  // The first gifting or sale moment inside the 90 days: coupon live ~5 days before (lib/promos.ts rule), ads ready a week before.
  const end = atDay(start, KIT_DAYS);
  const ev = upcoming(market, start, KIT_DAYS).find((e) => (e.kind === "gifting" || e.kind === "peak") && daysBetween(e.start, ymd(start)) >= 3 && e.start <= end);
  if (ev) {
    const d = daysBetween(ev.start, ymd(start));
    const d7 = Math.max(1, d - 7), d5 = Math.max(1, d - 5);
    out.push(step("season-ads", d7, { area: "season", rocco: true, job: "budget_up", title: `Day ${d7}: get ready for ${ev.name} (${fmtDate(ev.start)})`, detail: `Shoppers start searching before the day. Rocco raises budgets on what sells in the week before and lowers them after; the bid ceiling still holds.${ev.expected ? " Amazon confirms the exact dates closer to the time." : ""}` }));
    out.push(step("season-coupon", d5, { area: "season", rocco: false, job: "coupon", title: `Day ${d5}: coupon for ${ev.name}`, detail: `${ev.kind === "peak" ? "15–20%" : "10–15%"} off, live ${fmtDate(atDay(start, d5))} to ${fmtDate(ev.end)}, so the badge shows while shoppers buy. Seller Central → Advertising → Coupons.` }));
  }
  const order: KitArea[] = ["listing", "ads", "promo", "reviews", "season", "stock", "check"];
  return out.sort((a, b2) => a.day - b2.day || order.indexOf(a.area) - order.indexOf(b2.area));
}

/** Where a saved kit is today: launches in N days, or day N of 90 with the phase and the next steps. */
export function kitProgress(steps: KitStep[], launch: string | undefined, now = new Date()): { before: number; day: number; phase: (typeof PHASES)[number]; next: KitStep[]; overdue: KitStep[]; finished: boolean } {
  const start = validDate(launch) ?? ymd(now);
  const day = daysBetween(ymd(now), start);
  const d = Math.max(0, day);
  return {
    before: day < 0 ? -day : 0,
    day: d,
    phase: phaseOf(Math.min(d, KIT_DAYS)),
    next: steps.filter((s) => s.day >= d).slice(0, 3),
    overdue: steps.filter((s) => s.day < d),
    finished: d > KIT_DAYS,
  };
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
  /** Profit per sale before ads, 0..1 (sets the break-even ACoS in the plan). */
  margin?: number;
  /** Plan steps the seller ticked done (KitStep ids). */
  done?: string[];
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
    margin: (() => { const m = Number(b.margin); const v = m > 1 ? m / 100 : m; return v > 0 && v < 1 ? Math.round(v * 100) / 100 : undefined; })(),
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
