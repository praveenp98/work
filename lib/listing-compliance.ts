/**
 * Compliance check before any listing text goes to Amazon (title, bullets, description, backend terms). Blocks claims
 * Amazon removes or that regulators act on, and warns on risky ones. It's a first line, not legal advice: every
 * listing change still needs a person's approval (lib/amazon/gateway.ts), whatever an auto-approve rule says.
 *  - block: disease / drug claims (FDA), pesticide claims without EPA registration (antibacterial, kills germs),
 *    "FDA approved", contact details or links, prices or promotions in the text, HTML or emoji, competitor brands
 *  - warn: unqualified green claims (FTC Green Guides), superlatives ("best", "#1"), guarantees, "made in USA"
 */
export interface ComplianceIssue { level: "block" | "warn"; rule: string; match: string; why: string }

const RULES: { level: "block" | "warn"; rule: string; re: RegExp; why: string }[] = [
  { level: "block", rule: "disease_claim", re: /\b(cures?|treats?|heals?|prevents?|diagnos(e|es|is))\b[^.]{0,40}\b(cancer|covid|coronavirus|diabetes|disease|infection|virus|flu|arthritis|depression|anxiety|adhd|alzheimer'?s?|autism|insomnia|acne|eczema|psoriasis)\b/i, why: "Disease or treatment claims make a product a drug (FDA); Amazon removes the listing." },
  { level: "block", rule: "fda_approved", re: /\bFDA[- ]?(approved|certified|registered)\b/i, why: "\"FDA approved\" is false for almost every product and Amazon removes it." },
  { level: "block", rule: "pesticide_claim", re: /\b(anti[- ]?bacterial|anti[- ]?microbial|anti[- ]?viral|kills? (99(\.9)?% of )?(germs|bacteria|viruses|mold)|sanitiz(es|ing) surfaces|disinfect(s|ant|ing)?)\b/i, why: "Germ-killing claims need EPA pesticide registration; Amazon removes listings without it." },
  { level: "block", rule: "contact", re: /(https?:\/\/|www\.|\b[a-z0-9.-]+\.(com|net|org|io|co)\b|\b[\w.+-]+@[\w-]+\.[\w.]+\b|\+?\d[\d\s().-]{8,}\d)/i, why: "Links, emails and phone numbers aren't allowed in listing text." },
  { level: "block", rule: "promo", re: /\b(free shipping|on sale|discount|limited time|% off|buy one get one|bogo|cheapest)\b/i, why: "Prices and promotions aren't allowed in listing text." },
  { level: "block", rule: "html", re: /<\/?[a-z][^>]*>/i, why: "HTML isn't allowed (Amazon strips or rejects it)." },
  { level: "block", rule: "emoji", re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, why: "Emoji and special symbols aren't allowed in listing text." },
  { level: "warn", rule: "green_claim", re: /\b(eco[- ]?friendly|environmentally friendly|biodegradable|compostable|non[- ]?toxic|green product|carbon[- ]?neutral)\b/i, why: "Unqualified green claims break the FTC Green Guides: say exactly what's true (e.g. \"compostable in industrial facilities\") and keep proof." },
  { level: "warn", rule: "superlative", re: /(#\s?1\b|\bnumber one\b|\bbest[- ]?sell(er|ing)\b|\bthe best\b|\btop[- ]rated\b)/i, why: "Unprovable superlatives (\"#1\", \"best seller\") are against Amazon's style rules." },
  { level: "warn", rule: "guarantee", re: /\b(guarantee[ds]?|money[- ]back|warranty|100% satisfaction)\b/i, why: "Guarantees must match what you actually offer; Amazon often removes them from titles and bullets." },
  { level: "warn", rule: "origin", re: /\bmade in (the )?(usa|u\.s\.a\.?|america)\b/i, why: "\"Made in USA\" needs all or virtually all of the product made in the US (FTC)." },
];

export function complianceIssues(text: string, o: { competitors?: string[] } = {}): ComplianceIssue[] {
  const out: ComplianceIssue[] = [];
  for (const r of RULES) { const m = text.match(r.re); if (m) out.push({ level: r.level, rule: r.rule, match: m[0].trim().slice(0, 60), why: r.why }); }
  for (const c of o.competitors ?? []) {
    const name = c.trim();
    if (name.length >= 3 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) out.push({ level: "block", rule: "competitor_brand", match: name, why: "Other brands' names aren't allowed in your listing text or backend terms." });
  }
  return out;
}

/** The text of a listing change, whatever its shape (title, bullets, description, keywords). */
export function listingText(x: unknown): string {
  if (typeof x === "string") return x;
  if (Array.isArray(x)) return x.map(listingText).join("\n");
  if (x && typeof x === "object") return Object.entries(x as Record<string, unknown>).filter(([k]) => !/^(sku|asin|id|marketplace|productType|language|languageTag)$/i.test(k)).map(([, v]) => listingText(v)).join("\n");
  return "";
}

export const blocking = (issues: ComplianceIssue[]) => issues.filter((i) => i.level === "block");
export const complianceMessage = (issues: ComplianceIssue[]) => blocking(issues).map((i) => `"${i.match}": ${i.why}`).join(" ");
