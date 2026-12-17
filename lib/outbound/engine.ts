/**
 * Outbound lead engine (Dec 16, 2026): pure functions, no imports, no network.
 * Used by scripts/leads/*.mjs (run with `node --experimental-strip-types`) and tested in engine.test.ts.
 *
 * Pipeline: signals (hiring posts, LinkedIn engagement, Shopify stores with an Amazon app, job changes)
 * → people (founder / e-com lead + work email) → dedupe → suppress → score → offer → first line → Smartlead DRAFT rows.
 * Nothing here sends anything. docs/LEAD-ENGINE.md explains the sources, the scores and the daily run.
 *
 * Prices are copied here (this file has no imports so plain Node can load it). engine.test.ts checks every one
 * against lib/pricing.ts, lib/tier.ts, lib/makeover.ts, lib/guarantee.ts and lib/partners.ts, so a price change
 * there fails the test until the copy here is updated too.
 */

// ── facts the copy may state (checked by the test) ──────────────────────────────────────────
export const FACTS = {
  hireMonthlyUsd: 279,
  hireAnnualUsd: 2790,
  guaranteeDays: 14,
  makeoverUsd: 19,
  freePreviews: 1,
  agencyMinAccounts: 10,
  agencyPerAccountYearlyUsd: 149, // per account per month, billed yearly (10+ band)
  agencyPerAccountMonthlyUsd: 179,
  partnerSharePct: 20,
  makeoverIncluded: 10, // listing makeovers included in Hire Rocco
} as const;

export const SITE_URL = "https://rocco.works";

// ── types ──────────────────────────────────────────────────────────────────────────────────
export type SignalKind = "hiring" | "engaged" | "shopify_amazon" | "job_change";
export type OrgType = "brand" | "agency" | "unknown";
export type Offer = "hire" | "aplus" | "agency";

export interface Evidence {
  kind: SignalKind;
  /** ISO date (YYYY-MM-DD) the signal happened: posted, commented, app added, started the job. */
  at?: string | null;
  /** Plain words for the "why" column and the first line, e.g. the job title or the app name. */
  detail: string;
  url?: string | null;
  /** Where it came from: "hiring_leads", "storeradar", "gojiberry", "monid", "manual". */
  source: string;
  /** Extra facts the first line can use (job title, app name, post topic, new title). */
  facts?: Record<string, string>;
}

export interface Lead {
  firstName: string;
  lastName?: string | null;
  title?: string | null;
  company: string;
  domain?: string | null;
  email?: string | null;
  emailVerified?: boolean | null;
  linkedinUrl?: string | null;
  /** ISO 3166 alpha-2, upper case. */
  country?: string | null;
  orgType: OrgType;
  /** Rough headcount when known. */
  employees?: number | null;
  evidence: Evidence[];
}

export interface Scored extends Lead {
  key: string;
  score: number;
  offer: Offer;
  why: string;
  firstLine: string;
  sendable: boolean;
  blockedBy: string[];
}

// ── normalising ────────────────────────────────────────────────────────────────────────────
export const cleanEmail = (e?: string | null) => (e ?? "").trim().toLowerCase() || null;

export function cleanDomain(d?: string | null): string | null {
  if (!d) return null;
  let s = d.trim().toLowerCase();
  s = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "");
  s = s.split(/[/?#]/)[0] ?? "";
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : null;
}

export const emailDomain = (e?: string | null) => cleanDomain(cleanEmail(e)?.split("@")[1]);

export function cleanLinkedin(u?: string | null): string | null {
  if (!u) return null;
  const m = /linkedin\.com\/in\/([^/?#]+)/i.exec(u);
  return m ? `https://www.linkedin.com/in/${decodeURIComponent(m[1]).toLowerCase()}` : null;
}

const norm = (s?: string | null) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** One key per person: email first, then LinkedIn, then company + name. */
export function leadKey(l: Pick<Lead, "email" | "linkedinUrl" | "company" | "domain" | "firstName" | "lastName">): string {
  const e = cleanEmail(l.email);
  if (e) return `e:${e}`;
  const li = cleanLinkedin(l.linkedinUrl);
  if (li) return `li:${li}`;
  return `n:${cleanDomain(l.domain) ?? norm(l.company)}:${norm(l.firstName)}:${norm(l.lastName)}`;
}

// ── dedupe ─────────────────────────────────────────────────────────────────────────────────
const evKey = (e: Evidence) => `${e.kind}|${e.at ?? ""}|${norm(e.detail)}`;

/** Merge people seen by several sources. Evidence is unioned; known fields win over empty ones. */
export function dedupe(leads: Lead[]): Lead[] {
  const out: Lead[] = [];
  const byKey = new Map<string, Lead>();
  const alias = (l: Lead) => {
    const ks = [leadKey(l)];
    const li = cleanLinkedin(l.linkedinUrl);
    if (li) ks.push(`li:${li}`);
    ks.push(`n:${cleanDomain(l.domain) ?? norm(l.company)}:${norm(l.firstName)}:${norm(l.lastName)}`);
    return ks;
  };
  for (const raw of leads) {
    const l: Lead = { ...raw, email: cleanEmail(raw.email), domain: cleanDomain(raw.domain) ?? emailDomain(raw.email), linkedinUrl: cleanLinkedin(raw.linkedinUrl), evidence: [...raw.evidence] };
    const keys = alias(l);
    const hit = keys.map((k) => byKey.get(k)).find(Boolean);
    if (!hit) {
      out.push(l);
      for (const k of keys) byKey.set(k, l);
      continue;
    }
    for (const f of ["lastName", "title", "domain", "email", "emailVerified", "linkedinUrl", "country", "employees"] as const) {
      if ((hit[f] === null || hit[f] === undefined || hit[f] === "") && l[f] !== null && l[f] !== undefined && l[f] !== "") (hit as unknown as Record<string, unknown>)[f] = l[f];
    }
    if (hit.orgType === "unknown") hit.orgType = l.orgType;
    const seen = new Set(hit.evidence.map(evKey));
    for (const e of l.evidence) if (!seen.has(evKey(e))) { hit.evidence.push(e); seen.add(evKey(e)); }
    for (const k of alias(hit)) byKey.set(k, hit);
  }
  return out;
}

// ── suppression ────────────────────────────────────────────────────────────────────────────
export interface Suppression {
  /** Unsubscribed or bounced addresses, and anyone who asked not to be contacted. */
  emails: string[];
  /** Whole domains: existing Rocco workspaces, competitors, their agencies, Praveen's own businesses. */
  domains: string[];
  /** Company names (lower case words) that must never be contacted or named. */
  names: string[];
}

/** Always on, whatever the file says: competitors (and their agencies) and hard rule 1 names. */
export const BUILT_IN_SUPPRESSION: Suppression = {
  emails: [],
  domains: [
    // Amazon itself
    "amazon.com", "amazon.co.uk", "amazon.de", "amazon.ca", "amazon.in", "a9.com", "aboutamazon.com",
    // PPC tools Rocco is compared with (lib/compare.ts, docs/COMPETITORS.md) and their agencies
    "helium10.com", "pacvue.com", "perpetua.io", "teikametrics.com", "fullcircleppc.com", "drppc.com", "drppc.ai",
    "junglescout.com", "sellerapp.com", "adbadger.com", "scaleinsights.com", "intentwise.com", "skai.io", "quartile.com",
    "sellics.com", "adtomic.com", "ppcentourage.com", "trellis.co", "zonguru.com", "datahawk.co", "carbon6.io",
    "myamazonguy.com", "marketplaceadpros.com", "datadoe.com",
    // Hard rule 1: the old business and its domain
    "fb-amz.com", "shelfpilot.com", "shelfpilot.ai",
  ],
  names: ["shelfpilot", "fbamz", "fb amz", "my amazon guy", "helium 10", "pacvue", "perpetua", "teikametrics", "full circle", "dr ppc", "jungle scout"],
};

export function mergeSuppression(...lists: Partial<Suppression>[]): Suppression {
  const s: Suppression = { emails: [], domains: [], names: [] };
  for (const l of lists) {
    s.emails.push(...(l.emails ?? []).map((e) => cleanEmail(e)).filter((e): e is string => !!e));
    s.domains.push(...(l.domains ?? []).map((d) => cleanDomain(d)).filter((d): d is string => !!d));
    s.names.push(...(l.names ?? []).map((n) => norm(n)).filter(Boolean));
  }
  return { emails: [...new Set(s.emails)], domains: [...new Set(s.domains)], names: [...new Set(s.names)] };
}

const domainHit = (d: string | null, list: string[]) => !!d && list.some((x) => d === x || d.endsWith(`.${x}`));

/** Why this lead must not be emailed, or [] when it may. */
export function suppressedBy(l: Lead, s: Suppression): string[] {
  const why: string[] = [];
  const e = cleanEmail(l.email);
  if (e && s.emails.includes(e)) why.push("unsubscribed or asked not to be contacted");
  const ds = [cleanDomain(l.domain), emailDomain(l.email)];
  if (ds.some((d) => domainHit(d, s.domains))) why.push("suppressed domain (customer, competitor or own business)");
  const company = ` ${norm(l.company)} `;
  if (s.names.some((n) => company.includes(` ${n} `))) why.push("suppressed company name");
  return why;
}

// ── scoring ────────────────────────────────────────────────────────────────────────────────
/** Points per signal before recency. Hiring is the strongest: they are about to pay a person $4–6K a month. */
export const SIGNAL_POINTS: Record<SignalKind, number> = { hiring: 45, engaged: 30, job_change: 25, shopify_amazon: 20 };

/** How much a signal still counts after N days. */
export function recency(days: number | null): number {
  if (days === null || Number.isNaN(days)) return 0.5; // date unknown: half credit
  if (days <= 7) return 1;
  if (days <= 21) return 0.85;
  if (days <= 45) return 0.6;
  if (days <= 90) return 0.35;
  return 0.1;
}

export const daysSince = (iso: string | null | undefined, today: string) => {
  if (!iso) return null;
  const a = Date.parse(iso.slice(0, 10)), b = Date.parse(today.slice(0, 10));
  return Number.isNaN(a) || Number.isNaN(b) ? null : Math.max(0, Math.round((b - a) / 86_400_000));
};

/** Decision power of the person we'd email. */
export function roleFit(title?: string | null): number {
  const t = ` ${norm(title)} `;
  if (/ (assistant|intern|coordinator|associate to|ea to|executive assistant) /.test(t)) return 0;
  if (/ (founder|co founder|owner|ceo|president|managing director|principal) /.test(t)) return 15;
  if (/ (head|vp|vice president|director|chief|coo|cmo|gm|general manager) /.test(t)) return 12;
  if (/ (ecommerce|e commerce|amazon|marketplace|digital) /.test(t) && / manager /.test(t)) return 8;
  if (/ manager /.test(t)) return 4;
  return 0;
}

/** Countries we email. Skip EU/UK until a GDPR basis is written down (docs/GTM-PLAYBOOK.md section 4). */
export const SEND_COUNTRIES = ["US", "CA"];

export function score(l: Lead, today: string): number {
  const best = new Map<SignalKind, number>();
  for (const e of l.evidence) {
    const pts = SIGNAL_POINTS[e.kind] * recency(daysSince(e.at, today));
    best.set(e.kind, Math.max(best.get(e.kind) ?? 0, pts));
  }
  const kinds = [...best.values()].sort((a, b) => b - a);
  let s = kinds[0] ?? 0;
  for (const extra of kinds.slice(1)) s += extra * 0.5; // stacked signals add, at half weight
  s += roleFit(l.title);
  if (l.email && l.emailVerified) s += 10;
  else if (l.email) s += 4;
  if ((l.country ?? "").toUpperCase() === "US") s += 5;
  if (l.employees && l.employees > 1000) s -= 25; // enterprises buy software through procurement, not cold email
  return Math.max(0, Math.min(100, Math.round(s)));
}

// ── offer ──────────────────────────────────────────────────────────────────────────────────
const APLUS_WORDS = /\b(a\+|a plus|listing|listings|catalog|catalogue|content|creative|images?|brand store|detail page|pdp)\b/i;

export function pickOffer(l: Lead): Offer {
  if (l.orgType === "agency") return "agency";
  const top = [...l.evidence].sort((a, b) => SIGNAL_POINTS[b.kind] - SIGNAL_POINTS[a.kind]);
  const hiring = top.find((e) => e.kind === "hiring");
  if (hiring) return /\b(ppc|advertising|ads|sponsored|account manager|marketplace manager|amazon manager|director of amazon|head of amazon)\b/i.test(hiring.detail) || !APLUS_WORDS.test(hiring.detail) ? "hire" : "aplus";
  const engaged = top.find((e) => e.kind === "engaged");
  if (engaged && APLUS_WORDS.test(`${engaged.detail} ${engaged.facts?.topic ?? ""}`)) return "aplus";
  if (engaged || top.some((e) => e.kind === "job_change")) return "hire";
  return "aplus"; // Shopify brand also selling on Amazon, no other signal: the $19 entry offer
}

// ── first line + why ───────────────────────────────────────────────────────────────────────
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
const tidyTitle = (t: string) => t.replace(/\s+/g, " ").replace(/\s*[-–|·]\s*(remote|hybrid|on-?site|full[- ]time|part[- ]time).*$/i, "").replace(/ job at .*$/i, "").trim().slice(0, 70);

function strongest(l: Lead, today: string): Evidence | undefined {
  return [...l.evidence].sort((a, b) => SIGNAL_POINTS[b.kind] * recency(daysSince(b.at, today)) - SIGNAL_POINTS[a.kind] * recency(daysSince(a.at, today)))[0];
}

/** The personal first line: one fact we actually saw, in plain words. Never invents numbers. */
export function firstLine(l: Lead, today: string): string {
  const e = strongest(l, today);
  if (!e) return `Came across ${l.company} while looking at Amazon sellers.`;
  const when = shortDate(e.at);
  switch (e.kind) {
    case "hiring": {
      const job = tidyTitle(e.facts?.jobTitle ?? e.detail);
      return `Saw ${l.company} is hiring ${/^[aeiou]/i.test(job) ? "an" : "a"} ${job}${when ? ` (posted ${when})` : ""}.`;
    }
    case "engaged":
      return e.facts?.topic ? `Saw your comment on ${e.facts.topic}${when ? ` (${when})` : ""}.` : `Saw your recent comment about ${e.detail}.`;
    case "job_change":
      return `Congrats on the new ${e.facts?.newTitle ?? l.title ?? "role"} role at ${l.company}.`;
    case "shopify_amazon": {
      const app = e.facts?.app ?? "an Amazon app";
      return e.facts?.addedRecently === "yes"
        ? `Noticed ${l.company} added ${app} to its Shopify store${when ? ` around ${when}` : ""}, so Amazon is getting more of your orders.`
        : `Noticed ${l.company} runs ${app} on its Shopify store, so you sell on Amazon too.`;
    }
  }
}

export function why(l: Lead, today: string): string {
  return [...l.evidence]
    .sort((a, b) => SIGNAL_POINTS[b.kind] - SIGNAL_POINTS[a.kind])
    .map((e) => {
      const d = daysSince(e.at, today);
      return `${e.kind}: ${e.detail}${d !== null ? ` (${d}d ago)` : ""}`;
    })
    .join("; ");
}

// ── links ──────────────────────────────────────────────────────────────────────────────────
export const OFFER_PATH: Record<Offer, string> = { hire: "/pricing", aplus: "/aplus-skill", agency: "/agency" };

/** Hackathon tracking: every link carries utm_source=coldemail so the tracker and PostHog split cold email out. */
export function ctaLink(offer: Offer, campaign: string, signal?: SignalKind): string {
  const u = new URL(OFFER_PATH[offer], SITE_URL);
  u.searchParams.set("utm_source", "coldemail");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaign.toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 60));
  if (signal) u.searchParams.set("utm_content", signal);
  return u.toString();
}

// ── copy ───────────────────────────────────────────────────────────────────────────────────
export interface Sender {
  name: string;
  /** Business name and postal address (CAN-SPAM). Empty = the campaign must not launch. */
  postalAddress: string;
}

export interface Step { subject: string; body: string; delayDays: number }

/** A rocco.works link with the cold-email UTM; `step` says which email it was in (utm_content). */
export function pageLink(path: string, campaign: string, step: string): string {
  const u = new URL(path, SITE_URL);
  u.searchParams.set("utm_source", "coldemail");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaign.toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 60));
  u.searchParams.set("utm_content", step);
  return u.toString();
}

/**
 * The copy (v2, Dec 17). Praveen: the v1-style emails ("your ads waste money", upload a report) got almost no replies.
 * v2 leads with something they can have for free and see: one listing redone by Rocco (3 titles, 5 bullets, backend
 * search terms, listing images and an A+ page from their own photos) on a review page they can share. Email 1 has no
 * link at all (reply to get it); the follow-ups explain one part of Rocco each and send them to the site.
 * {{first_name}}, {{company_name}} and {{first_line}} are Smartlead merge tags (first_line is a custom field).
 * Every email: at most one link, a reply-"no" opt-out, the sender's postal address and "not affiliated with Amazon".
 * Claims: only what is true today (docs/LEAD-ENGINE.md "Claims check"). The free listing is a sample of the software's
 * own output, made in Praveen's workspace with link mode and shared with a /review link (hard rule 2: no service).
 */
export function sequence(offer: Offer, campaign: string, sender: Sender): Step[] {
  const f = FACTS;
  const foot = `\n\n${sender.name}\nRocco (rocco.works)\n${sender.postalAddress || "[POSTAL ADDRESS NEEDED BEFORE LAUNCH]"}\nNot affiliated with Amazon. Not for you? Reply "no" and I won't email again.`;
  const demo = pageLink("/demo", campaign, "e2_demo");
  const listingOffer = (whose: string) =>
    `Send me the link to ${whose} (or just tell me which one) and I'll send you back, free:\n\n` +
    `- 3 title options, aimed at the searches shoppers actually type\n` +
    `- 5 bullets and the backend search terms\n` +
    `- a set of listing images and a full A+ page (up to 10 images), made from your own product photos\n\n` +
    `It all comes on one page you can share with your team and comment on. Nothing touches your Amazon account; you copy what you like.`;

  const step1: Record<Offer, Step> = {
    hire: {
      subject: "a better listing for {{company_name}}",
      delayDays: 0,
      body:
        `Hi {{first_name}},\n\n{{first_line}} Whoever you hire will spend their first weeks rewriting listings and checking ads every morning. I built Rocco, an AI that does both, and I'd like to show you on your own product before you decide anything.\n\n` +
        listingOffer("one of your products") + `\n\nJust reply with the link.` + foot,
    },
    aplus: {
      subject: "a better listing for {{company_name}}",
      delayDays: 0,
      body:
        `Hi {{first_name}},\n\n{{first_line}} I built Rocco, an AI that writes and designs Amazon listings, and I'd like to show you what it does with one of yours.\n\n` +
        listingOffer("one of your products") + `\n\nJust reply with the link.` + foot,
    },
    agency: {
      subject: "a listing rewrite for one of your clients",
      delayDays: 0,
      body:
        `Hi {{first_name}},\n\n{{first_line}} I manage Amazon accounts too, and I built Rocco to take the repetitive work off my plate: listings and the morning ad checks across every account.\n\n` +
        listingOffer("one of your clients' products") + `\n\nJust reply with the link. If it's good, it's something you can show that client this week.` + foot,
    },
  };

  const step2: Step = {
    subject: "",
    delayDays: 2,
    body:
      `Hi {{first_name}},\n\nListings are the part people try first. The rest of Rocco is the daily work: every morning it reads your ads, stock and listings and lists what to fix (searches that spend and never sell, bids, budgets running out, stock running low). You tap approve, it makes the change in Amazon, logs who approved it, and you can undo any change.\n\n` +
      `You can click through it on a demo account, no sign-up, or watch the 2-minute tour: ${demo}\n\nThe free listing offer still stands: reply with a product link.` + foot,
  };

  const step3: Record<Offer, Step> = {
    hire: {
      subject: "",
      delayDays: 3,
      body:
        `Hi {{first_name}},\n\nOne comparison before you hire: a good Amazon PPC person costs $4-6K a month. Rocco is $${f.hireMonthlyUsd} a month (or $${f.hireAnnualUsd.toLocaleString("en-US")} a year), with a ${f.guaranteeDays}-day money-back guarantee, and it includes ${f.makeoverIncluded} listing makeovers.\n\n` +
        `It doesn't replace strategy. It does the checks and the changes every morning, so whoever owns Amazon (you, or the person you hire) spends their time on decisions.\n\n` +
        `You can connect your account and see everything Rocco would do, read-only and free, before you pay anything: ${pageLink("/pricing", campaign, "e3_pricing")}\n\nIt's new, so I don't have customer results to show you yet; you'd see your own numbers first.` + foot,
    },
    aplus: {
      subject: "",
      delayDays: 3,
      body:
        `Hi {{first_name}},\n\nIf you use Claude, you can do the A+ part yourself: add Rocco to Claude, ask for an A+ page for a listing, and it plans the page, makes the images from your own photos and shows you the page right in the chat. It goes on Amazon only after you say yes (Amazon reviews it first), and you can undo it.\n\n` +
        `Your first listing's images are free to preview. It's $${f.makeoverUsd} per listing when you publish one. Setup takes a few minutes: ${pageLink("/aplus-skill", campaign, "e3_aplus")}` + foot,
    },
    agency: {
      subject: "",
      delayDays: 3,
      body:
        `Hi {{first_name}},\n\nHow it works for agencies: one login, every client account. Each morning Rocco lists what to fix per account; your team approves; it makes the change in Amazon and logs who approved it, so you have a record for every client.\n\n` +
        `Rocco Agency is from $${f.agencyPerAccountYearlyUsd} per account a month billed yearly ($${f.agencyPerAccountMonthlyUsd} monthly), from ${f.agencyMinAccounts} accounts. If you'd rather refer clients than run it yourself, partners get ${f.partnerSharePct}% of every payment for as long as the client stays.\n\n` +
        `Details: ${pageLink("/agency", campaign, "e3_agency")}` + foot,
    },
  };

  const step4: Step = {
    subject: "",
    delayDays: 5,
    body: `Hi {{first_name}},\n\nI'll leave it here. If a better listing for one of your products would help in the new year, reply with the product link any time and I'll send it over.` + foot,
  };

  return [step1[offer], step2, step3[offer], step4];
}

/** Plain text → the HTML Smartlead stores, with no styling (reads like a typed email). */
export const toHtml = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");

// ── the whole pass ─────────────────────────────────────────────────────────────────────────
export function rank(leads: Lead[], supp: Suppression, today: string): Scored[] {
  return dedupe(leads)
    .map((l): Scored => {
      const blockedBy = suppressedBy(l, supp);
      const c = (l.country ?? "").toUpperCase();
      if (c && !SEND_COUNTRIES.includes(c)) blockedBy.push(`country ${c} not emailed yet`);
      if (!l.email) blockedBy.push("no email yet");
      const ed = emailDomain(l.email), cd = cleanDomain(l.domain);
      if (ed && cd && ed !== cd && !ed.endsWith(`.${cd}`)) blockedBy.push(`email is at ${ed}, not ${cd}: check it is the right person`);
      if (l.email && !cd) blockedBy.push("company domain unknown: check the email belongs to this company");
      return { ...l, key: leadKey(l), score: score(l, today), offer: pickOffer(l), why: why(l, today), firstLine: firstLine(l, today), sendable: blockedBy.length === 0, blockedBy };
    })
    .sort((a, b) => Number(b.sendable) - Number(a.sendable) || b.score - a.score);
}

/** Smartlead lead rows (add_leads_to_campaign). first_line, signal and score go in custom_fields. */
export function smartleadRow(s: Scored) {
  return {
    email: s.email as string,
    first_name: s.firstName,
    last_name: s.lastName ?? "",
    company_name: s.company,
    website: s.domain ?? "",
    linkedin_profile: s.linkedinUrl ?? "",
    location: s.country ?? "",
    custom_fields: { first_line: s.firstLine, job_title: s.title ?? "", signal: s.evidence[0]?.kind ?? "", score: String(s.score), why: s.why.slice(0, 250) },
  };
}
