import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { brainOn } from "./brain";
import { complianceIssues } from "./listing-compliance";
import { LISTING_COPY_SYSTEM, LISTING_COPY_VERSION } from "./prompts/listing-copy";
import { LISTING_MONTH_SYSTEM, LISTING_MONTH_VERSION } from "./prompts/listing-calendar";
import type { ListingPlan } from "./rules/listing-calendar";

/**
 * Listing copy for a seller who doesn't know what to write (Dec 16, Praveen: "when a fresh listing person is coming
 * they don't know"). From a few words + product photos (+ the marketplace), Claude writes three titles, five bullets,
 * backend search terms and the searches it aimed at. Every line goes through the listing compliance check: blocked
 * claims are dropped before the seller sees them. Pure helpers tested in lib/listing-copy.test.ts.
 */

export interface ListingCopy {
  titles: { style: "search" | "clear" | "bold"; text: string }[];
  bullets: string[];
  searchTerms: string;
  searches: string[];
  missing: string[];
}

const Out = z.object({
  titles: z.array(z.object({ style: z.string(), text: z.string() })),
  bullets: z.array(z.string()),
  searchTerms: z.string(),
  searches: z.array(z.string()),
  missing: z.array(z.string()),
});

const LANG_BY_HOST: Record<string, string> = {
  "amazon.fr": "French", "amazon.de": "German", "amazon.it": "Italian", "amazon.es": "Spanish", "amazon.nl": "Dutch",
  "amazon.se": "Swedish", "amazon.pl": "Polish", "amazon.com.mx": "Spanish", "amazon.com.br": "Portuguese",
  "amazon.co.jp": "Japanese", "amazon.com.tr": "Turkish", "amazon.com.be": "French",
};

/** The language to write in, from the pasted link's Amazon site (English when unknown). */
export function languageFor(link?: string): string {
  if (!link) return "English";
  let host = "";
  try { host = new URL(/^https?:\/\//.test(link) ? link : `https://${link}`).hostname.replace(/^www\./, ""); } catch { return "English"; }
  return LANG_BY_HOST[host] ?? "English";
}

/** Health and disease claims Amazon removes (supplements, cosmetics): never in copy Rocco writes. */
export const HEALTH = /\b(cures?|treats?|treatment|heals?|prevents? (disease|cancer|illness)|disease|weight[- ]loss|lose weight|anti[- ]?ag(e|ing)|clinically proven|fda[- ]approved|detox|pain relief|relieves? pain|joint pain)\b/i;

/** Byte length the way Amazon counts backend search terms. */
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Clean what the model returned: compliant lines only, sane lengths, backend terms under 240 bytes. */
export function cleanCopy(raw: z.infer<typeof Out>): ListingCopy {
  const ok = (t: string) => !complianceIssues(t).length && !HEALTH.test(t); // Rocco wrote it, so warnings go too
  const styles = ["search", "clear", "bold"] as const;
  const titles = raw.titles
    .map((t, i) => ({ style: (styles as readonly string[]).includes(t.style) ? (t.style as ListingCopy["titles"][number]["style"]) : styles[i] ?? "search", text: t.text.replace(/\s+/g, " ").replace(/!/g, "").trim().slice(0, 200) }))
    .filter((t) => t.text.length >= 20 && ok(t.text))
    .slice(0, 3);
  const bullets = raw.bullets.map((b) => b.replace(/\s+/g, " ").trim().slice(0, 500)).filter((b) => b.length >= 20 && ok(b)).slice(0, 5);
  let terms = raw.searchTerms.toLowerCase().replace(/[,;]+/g, " ").replace(/\s+/g, " ").trim();
  while (bytes(terms) > 240) terms = terms.replace(/\s*\S+$/, "");
  return {
    titles, bullets, searchTerms: ok(terms) ? terms : "",
    searches: raw.searches.map((s) => s.trim()).filter(Boolean).slice(0, 8),
    missing: raw.missing.map((s) => s.trim()).filter(Boolean).slice(0, 3),
  };
}

let client: Anthropic | null = null;

const COUNTRY_LANG: Record<string, string> = { FR: "French", DE: "German", IT: "Italian", ES: "Spanish", NL: "Dutch", SE: "Swedish", PL: "Polish", MX: "Spanish", BR: "Portuguese", JP: "Japanese", TR: "Turkish", BE: "French" };
export const languageForCountry = (c?: string) => COUNTRY_LANG[String(c ?? "").toUpperCase()] ?? "English";

/** Input for a connected product: its live listing + the searches that already sell it (orders first). */
export function copyInput(l: { title: string; bullets: string[]; keywords?: string; brand?: string; images?: string[] }, terms: { t: string; o: number; sa: number; c: number }[], country: string, note = ""): Parameters<typeof writeListingCopy>[0] {
  const sell = [...terms].filter((t) => t.o > 0).sort((a, b) => b.o - a.o || b.sa - a.sa).slice(0, 15);
  const clicks = [...terms].filter((t) => t.o === 0 && t.c >= 5).sort((a, b) => b.c - a.c).slice(0, 5);
  return {
    what: note.slice(0, 600), photos: (l.images ?? []).slice(0, 2), language: languageForCountry(country), brand: l.brand,
    title: l.title, bullets: l.bullets.join("\n"), keywords: l.keywords,
    searches: [...sell.map((t) => `${t.t} (${t.o} orders)`), ...clicks.map((t) => `${t.t} (${t.c} clicks, no orders yet)`)],
  };
}

export async function writeListingCopy(o: { what: string; photos: string[]; link?: string; language?: string; brand?: string; title?: string; bullets?: string; keywords?: string; searches?: string[] }): Promise<ListingCopy | null> {
  if (!brainOn()) return null;
  const input = [
    `Marketplace language: ${o.language ?? languageFor(o.link)}`,
    o.searches?.length ? `Searches that already bring this product orders on Amazon (real ad data, best first). Lead the title with the top ones and cover the rest across the title, bullets and backend terms:\n${o.searches.join("\n")}` : "",
    o.keywords ? `Current backend search terms: ${o.keywords}` : "",
    o.brand ? `Brand: ${o.brand}` : "",
    `What the seller says the product is: ${o.what || "(nothing typed: work from the photos)"}`,
    o.title ? `Their current title (improve it): ${o.title}` : "",
    o.bullets ? `Their current bullets (improve them):\n${o.bullets}` : "",
    o.photos.length ? `${o.photos.length} product photo(s) attached.` : "No photos.",
  ].filter(Boolean).join("\n");
  const pics = o.photos.filter((u) => /^https:\/\//.test(u)).slice(0, 3).map((url) => ({ type: "image" as const, source: { type: "url" as const, url } }));
  const ask = (withPics: boolean) => (client ??= new Anthropic()).beta.messages.parse({
    model: "claude-opus-5-5", max_tokens: 4000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Out) },
    system: [{ type: "text", text: LISTING_COPY_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: withPics && pics.length ? [...pics, { type: "text" as const, text: input }] : input }],
  });
  try {
    const res = await ask(true).catch((e) => { if (!pics.length) throw e; console.warn(`[${LISTING_COPY_VERSION}] photos skipped`, e instanceof Error ? e.message : e); return ask(false); });
    console.info(`[ai] ${LISTING_COPY_VERSION} in=${res.usage?.input_tokens ?? 0} out=${res.usage?.output_tokens ?? 0}`);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    const c = cleanCopy(res.parsed_output);
    return c.titles.length && c.bullets.length ? c : null;
  } catch (e) {
    console.warn(`[${LISTING_COPY_VERSION}] failed`, e instanceof Error ? e.message : e);
    return null;
  }
}

// ---------------------------------------------------------------- listing calendar (Dec 21)
const MonthOut = z.object({ bullet: z.string(), searchTerms: z.string() });

/** Clean the monthly bullet: compliant, sane length; extra terms lowercase, no brand. Pure (tested). */
export function cleanMonth(raw: z.infer<typeof MonthOut>, brand?: string): { bullet?: string; searchTerms: string } {
  const b = raw.bullet.replace(/\s+/g, " ").replace(/!/g, "").trim().slice(0, 500);
  const okB = b.length >= 40 && !complianceIssues(b).length && !HEALTH.test(b);
  const br = (brand ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const terms = raw.searchTerms.toLowerCase().replace(/[,;]+/g, " ").split(/\s+/).filter((w) => w && !br.includes(w) && !/^b0[a-z0-9]{8}$/.test(w)).slice(0, 12).join(" ");
  return { ...(okB ? { bullet: b } : {}), searchTerms: !complianceIssues(terms).length && !HEALTH.test(terms) ? terms : "" };
}

/** The plan's input for the writer, as plain lines. Pure (tested). */
export function monthInput(l: { title: string; bullets: string[]; brand?: string }, plan: ListingPlan, language: string): string {
  const s = plan.searches.slice(0, 10).map((x) => `${x.search}${x.volume ? ` (${x.volume.toLocaleString("en-US")} searches this month${x.rising ? ", rising" : ""})` : x.rising ? " (rising in Brand Analytics)" : ""}`);
  const m = plan.newBulletFocus === "season" && plan.moment ? `Season moment: ${plan.moment.name} in ${plan.moment.daysToStart} days. Season words: ${plan.moment.words.join(", ") || "(none)"}.${plan.moment.evidence.length ? ` Shoppers already search: ${plan.moment.evidence.join(", ")}.` : ""}` : "No season moment: cover this month's rising searches.";
  return [
    `Marketplace language: ${language}`,
    l.brand ? `Brand: ${l.brand}` : "",
    `Live title (stays): ${l.title}`,
    `Live bullets:\n${l.bullets.map((b) => `- ${b}`).join("\n")}`,
    `Searches this month:\n${s.join("\n")}`,
    plan.missingWords.length ? `Words shoppers used that the listing never says: ${plan.missingWords.join(", ")}` : "",
    m,
  ].filter(Boolean).join("\n");
}

/** This month's new bullet + extra backend words. Null when Claude is off or refused (the plan still works without it). */
export async function writeMonthBullet(l: { title: string; bullets: string[]; brand?: string }, plan: ListingPlan, country?: string): Promise<{ bullet?: string; searchTerms: string } | null> {
  if (!brainOn() || plan.replaceAt === undefined) return null;
  try {
    const res = await (client ??= new Anthropic()).beta.messages.parse({
      model: "claude-opus-5-5", max_tokens: 1500, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(MonthOut) },
      system: [{ type: "text", text: LISTING_MONTH_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: monthInput(l, plan, languageForCountry(country)) }],
    });
    console.info(`[ai] ${LISTING_MONTH_VERSION} in=${res.usage?.input_tokens ?? 0} out=${res.usage?.output_tokens ?? 0}`);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    return cleanMonth(res.parsed_output, l.brand);
  } catch (e) {
    console.warn(`[${LISTING_MONTH_VERSION}] failed`, e instanceof Error ? e.message : e);
    return null;
  }
}
