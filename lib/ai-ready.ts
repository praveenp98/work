import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { brainOn } from "./brain";
import { HEALTH } from "./listing-copy";
import { complianceIssues } from "./listing-compliance";
import type { Listing } from "./listings";
import { AI_READY_COVERAGE_SYSTEM, AI_READY_OUTSIDE_SYSTEM, AI_READY_SYSTEM, AI_READY_VERSION } from "./prompts/ai-ready";

/**
 * AI shopping check (Dec 21, docs/AI-SHOPPING-CHECK.md, plan docs/PLAN-3-PRODUCTS.md §3): does this listing answer the
 * 20 questions shoppers ask AI shopping assistants about this kind of product?
 *  1. Claude writes the questions (from the listing and, when the account is connected, the full-sentence searches
 *     real shoppers typed: Search Query Performance), judges each one answered / half / missing with the exact quote,
 *     and writes fixes (bullets, an A+ "questions answered" module, image callouts) mapped to question ids.
 *  2. The code checks every quote is really in the listing text (else "missing"), scores it, and cleans the fixes
 *     (listing rules + health-claim filter). Pure parts are tested in lib/ai-ready.test.ts.
 *  3. Optional: the same 20 questions against one competitor page (the Dec 6 public-page fallback, one page), and
 *     "what Claude said today" for 3 shopper prompts: is the brand named? Never a rank, never a guarantee.
 */

export type Coverage = "answered" | "half" | "missing";
export interface ShopperQuestion { id: string; q: string; from: "searches" | "category" }
export interface QuestionCheck { id: string; status: Coverage; quote: string }
export interface AiScore { answered: number; half: number; missing: number; total: number; /** answered + half/2, out of total. */ points: number; /** 0–100. */ pct: number }
export interface AiFixes {
  bullets: { text: string; answers: string[] }[];
  aplus: { headline: string; items: { id: string; q: string; a: string }[] };
  callouts: { text: string; answers: string[] }[];
}
export interface OutsideCheck { at: string; brand: string; answers: { prompt: string; named: boolean; brands: string[]; note: string }[] }
export interface AiReady {
  version: string; at: string; asin?: string; /** Connected account only: the SKU, for "Fix all". */ sku?: string; title: string; brand?: string;
  /** The listing's bullets as they were checked (the "before" for Fix all). */
  bullets: string[];
  /** Where the listing text came from: the connected account (official), the public page, or typed in. */
  source: "account" | "page" | "typed";
  questions: ShopperQuestion[];
  checks: QuestionCheck[];
  score: AiScore;
  fixes: AiFixes;
  /** 3 shopper prompts for the outside-AI check (no brand in them). */
  prompts: string[];
  /** How many real shopper searches went into the questions. */
  searches: number;
  competitor?: { asin?: string; title: string; brand?: string; checks: QuestionCheck[]; score: AiScore };
  outside?: OutsideCheck;
}

// ---------- pure helpers (tested) ----------

/** The text an AI shopping assistant reads: title, bullets, description, A+ text when we have it. */
export function listingText(l: Pick<Listing, "title" | "bullets" | "description">, aplusText = ""): string {
  return [l.title, ...l.bullets, l.description ?? "", aplusText].map((s) => String(s ?? "").trim()).filter(Boolean).join("\n");
}

/** Lowercase, straight quotes, one space: so a quote with different spacing or curly quotes still matches. */
export const norm = (s: string) => String(s ?? "").toLowerCase().replace(/[‘’‛`´]/g, "'").replace(/[“”„]/g, '"').replace(/[‐-―]/g, "-").replace(/\s+/g, " ").trim();

const QUESTION_WORD = /^(how|what|which|who|is|are|can|does|do|why|where|when|will|should|could)\b/i;
/** Searches that read like a question to an assistant: 5+ words, or starts with a question word. */
export const isSentenceSearch = (q: string) => { const t = q.trim(); return t.split(/\s+/).filter(Boolean).length >= 5 || QUESTION_WORD.test(t); };

/**
 * The full-sentence searches real shoppers typed for this product (Search Query Performance rows, and Brand
 * Analytics rows when given), most searched first. SQP rows are per child ASIN; with no ASIN, all rows count.
 */
export function shopperSearches(sqp: Record<string, unknown>[], asin?: string, ba: Record<string, unknown>[] = [], max = 25): string[] {
  const vol = new Map<string, number>();
  const want = asin?.toUpperCase();
  for (const r of sqp) {
    if (want && String(r.child_asin ?? "").toUpperCase() !== want) continue;
    const q = String(r.search_query ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!q || !isSentenceSearch(q)) continue;
    vol.set(q, Math.max(vol.get(q) ?? 0, Number(r.search_query_volume) || 0) + (Number(r.child_asin_click_count) || 0));
  }
  for (const r of ba) {
    const q = String(r.search_term ?? r.searchTerm ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!q || !isSentenceSearch(q)) continue;
    // Brand Analytics gives a rank (1 = most searched), not a volume.
    const rank = Number(r.search_frequency_rank ?? r.rank) || 1_000_000;
    vol.set(q, Math.max(vol.get(q) ?? 0, 1_000_000 / rank));
  }
  return [...vol.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([q]) => q);
}

/** Questions as the model wrote them, cleaned: ids q1..qN, no blanks or repeats, at most 20. */
export function cleanQuestions(raw: { q: string; from?: string }[]): ShopperQuestion[] {
  const seen = new Set<string>();
  const out: ShopperQuestion[] = [];
  for (const r of raw) {
    const q = String(r.q ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
    const k = norm(q).replace(/[?.!]+$/, "");
    if (q.length < 8 || seen.has(k)) continue;
    seen.add(k);
    out.push({ id: `q${out.length + 1}`, q: /[?]$/.test(q) ? q : `${q}?`, from: r.from === "searches" ? "searches" : "category" });
    if (out.length === 20) break;
  }
  return out;
}

/**
 * The model's judgement, checked: one entry per question in order; "answered"/"half" only if its quote is literally
 * in the listing text (after normalising spaces, case and quote marks), else "missing" with no quote.
 */
export function validateChecks(raw: { id: string; status: string; quote?: string }[], questions: ShopperQuestion[], text: string): QuestionCheck[] {
  const hay = norm(text);
  const by = new Map(raw.map((r) => [String(r.id), r]));
  return questions.map((q) => {
    const r = by.get(q.id);
    const status: Coverage = r?.status === "answered" || r?.status === "half" ? r.status : "missing";
    const quote = String(r?.quote ?? "").replace(/^["'“”]+|["'“”]+$/g, "").trim();
    const real = quote.length >= 3 && hay.includes(norm(quote));
    return status !== "missing" && real ? { id: q.id, status, quote: quote.slice(0, 300) } : { id: q.id, status: "missing", quote: "" };
  });
}

export function score(checks: QuestionCheck[]): AiScore {
  const answered = checks.filter((c) => c.status === "answered").length;
  const half = checks.filter((c) => c.status === "half").length;
  const total = checks.length;
  const points = answered + half / 2;
  return { answered, half, missing: total - answered - half, total, points, pct: total ? Math.round((points / total) * 100) : 0 };
}

/** The questions still open (half or missing): what "Fix all" fixes. */
export const openQuestions = (checks: QuestionCheck[]) => checks.filter((c) => c.status !== "answered").map((c) => c.id);

const okLine = (t: string) => !complianceIssues(t).length && !HEALTH.test(t);

/** Fixes as the model wrote them, cleaned: listing rules, health-claim filter, lengths, and only real open question ids. */
export function cleanFixes(raw: { bullets?: { text: string; answers?: string[] }[]; aplus?: { headline?: string; items?: { id: string; q?: string; a: string }[] }; callouts?: { text: string; answers?: string[] }[] }, questions: ShopperQuestion[], checks: QuestionCheck[]): AiFixes {
  const open = new Set(openQuestions(checks));
  const qText = new Map(questions.map((q) => [q.id, q.q]));
  const ids = (a?: string[]) => [...new Set((a ?? []).map(String).filter((x) => open.has(x)))];
  const bullets = (raw.bullets ?? [])
    .map((b) => ({ text: String(b.text ?? "").replace(/\s+/g, " ").replace(/!/g, "").trim().slice(0, 500), answers: ids(b.answers) }))
    .filter((b) => b.text.length >= 20 && b.answers.length && okLine(b.text)).slice(0, 5);
  const items = (raw.aplus?.items ?? [])
    .map((i) => ({ id: String(i.id), q: qText.get(String(i.id)) ?? "", a: String(i.a ?? "").replace(/\s+/g, " ").trim().slice(0, 240) }))
    .filter((i) => open.has(i.id) && i.q && i.a.length >= 10 && okLine(i.a)).slice(0, 6);
  const headline = String(raw.aplus?.headline ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const callouts = (raw.callouts ?? [])
    .map((c) => ({ text: String(c.text ?? "").replace(/\s+/g, " ").trim().slice(0, 60), answers: ids(c.answers) }))
    .filter((c) => c.text.length >= 3 && c.answers.length && okLine(c.text)).slice(0, 6);
  return { bullets, aplus: { headline: items.length ? headline || "Your questions, answered" : "", items }, callouts };
}

/** How many open questions the fixes answer (a question counts once). */
export function fixedCount(f: AiFixes): number {
  return new Set([...f.bullets.flatMap((b) => b.answers), ...f.aplus.items.map((i) => i.id), ...f.callouts.flatMap((c) => c.answers)]).size;
}

/** "Fix all": Rocco's new bullets first, then the current ones that still fit, 5 at most (what Amazon shows). */
export function fixAllBullets(f: AiFixes, current: string[]): string[] {
  const seen = new Set<string>();
  return [...f.bullets.map((b) => b.text), ...current].map((b) => b.trim()).filter((b) => b && !seen.has(norm(b)) && seen.add(norm(b))).slice(0, 5);
}

/** A "[fill in: …]" gap the seller still has to fill before anything goes live. */
export const hasGap = (t: string | string[]) => (Array.isArray(t) ? t : [t]).some((x) => /\[fill in/i.test(x));

/** Is the brand named in an answer? Whole word, case-insensitive; very short brands need an exact word. */
export function brandNamed(brand: string, text: string): boolean {
  const b = norm(brand).replace(/[^a-z0-9 &'-]/g, "").trim();
  if (b.length < 2) return false;
  const esc = b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(norm(text));
}

/** Short, storable copy of a check (dashboard keeps one per product). */
export const slim = (r: AiReady): AiReady => ({ ...r, questions: r.questions.slice(0, 20), checks: r.checks.slice(0, 20) });

/** Free public tool limits (/tools/ai-shopping-check): checks per IP per day, and for the whole site. */
export const FREE_AI = { perIpDay: 3, globalDay: 150 } as const;

/** Due again? Checks are kept for 30 days, then the card offers a fresh one. */
export const AI_READY_DAYS = 30;
export const aiReadyDue = (at: string | undefined, now = new Date()) => !at || now.getTime() - Date.parse(at) >= AI_READY_DAYS * 86_400_000;

// ---------- Claude ----------

const Main = z.object({
  questions: z.array(z.object({ q: z.string(), from: z.string() })),
  coverage: z.array(z.object({ id: z.string(), status: z.string(), quote: z.string() })),
  fixes: z.object({
    bullets: z.array(z.object({ text: z.string(), answers: z.array(z.string()) })),
    aplus: z.object({ headline: z.string(), items: z.array(z.object({ id: z.string(), q: z.string(), a: z.string() })) }),
    callouts: z.array(z.object({ text: z.string(), answers: z.array(z.string()) })),
  }),
  prompts: z.array(z.string()),
});
const Cov = z.object({ coverage: z.array(z.object({ id: z.string(), status: z.string(), quote: z.string() })) });
const Out = z.object({ answers: z.array(z.object({ prompt: z.string(), brands: z.array(z.string()), note: z.string() })) });

let client: Anthropic | null = null;
const call = <T extends z.ZodTypeAny>(system: string, input: string, schema: T, max = 6000) => (client ??= new Anthropic()).beta.messages.parse({
  model: "claude-opus-5-5", max_tokens: max, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
  output_config: { effort: "low", format: betaZodOutputFormat(schema) },
  system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
  messages: [{ role: "user", content: input }],
});
const log = (what: string, u?: { input_tokens?: number; output_tokens?: number }) => console.info(`[ai] ${AI_READY_VERSION} ${what} in=${u?.input_tokens ?? 0} out=${u?.output_tokens ?? 0}`);
const listingBlock = (l: Pick<Listing, "title" | "bullets" | "description" | "brand">, aplusText = "") => [
  `Title: ${l.title}`, l.brand ? `Brand: ${l.brand}` : "", `Bullets:\n${l.bullets.map((b) => `- ${b}`).join("\n") || "(none)"}`,
  l.description ? `Description: ${l.description.slice(0, 2000)}` : "", aplusText ? `A+ text: ${aplusText.slice(0, 3000)}` : "",
].filter(Boolean).join("\n");

/** Run the check on one listing. Null when Claude is off or didn't answer usefully. */
export async function aiShoppingCheck(o: { listing: Pick<Listing, "title" | "bullets" | "description" | "brand" | "asin">; source: AiReady["source"]; searches?: string[]; aplusText?: string; now?: Date }): Promise<AiReady | null> {
  if (!brainOn()) return null;
  const searches = (o.searches ?? []).slice(0, 25);
  const input = [
    listingBlock(o.listing, o.aplusText),
    searches.length ? `Searches real shoppers typed on Amazon for this product (most searched first):\n${searches.join("\n")}` : "No shopper searches available: write questions from the category.",
  ].join("\n\n");
  try {
    const res = await call(AI_READY_SYSTEM, input, Main);
    log("check", res.usage);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    const p = res.parsed_output;
    const questions = cleanQuestions(p.questions);
    if (questions.length < 10) return null;
    // The model numbered its own coverage q1..qN in the order it wrote them; map by position when ids don't line up.
    const raw = p.coverage.map((c, i) => ({ ...c, id: questions.some((q) => q.id === c.id) ? c.id : `q${i + 1}` }));
    const checks = validateChecks(raw, questions, listingText(o.listing, o.aplusText));
    return {
      version: AI_READY_VERSION, at: (o.now ?? new Date()).toISOString(), asin: o.listing.asin, title: o.listing.title.slice(0, 300), brand: o.listing.brand, bullets: o.listing.bullets.slice(0, 10),
      source: o.source, questions, checks, score: score(checks), fixes: cleanFixes(p.fixes, questions, checks),
      prompts: p.prompts.map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 3), searches: searches.length,
    };
  } catch (e) {
    console.warn(`[${AI_READY_VERSION}] failed`, e instanceof Error ? e.message : e);
    return null;
  }
}

/** The same questions against a competitor's page. */
export async function competitorCoverage(questions: ShopperQuestion[], l: Pick<Listing, "title" | "bullets" | "description" | "brand" | "asin">): Promise<AiReady["competitor"] | null> {
  if (!brainOn() || !questions.length) return null;
  const input = `${listingBlock(l)}\n\nQuestions:\n${questions.map((q) => `${q.id}: ${q.q}`).join("\n")}`;
  try {
    const res = await call(AI_READY_COVERAGE_SYSTEM, input, Cov, 3000);
    log("competitor", res.usage);
    if (!res.parsed_output) return null;
    const checks = validateChecks(res.parsed_output.coverage, questions, listingText(l));
    return { asin: l.asin, title: l.title.slice(0, 300), brand: l.brand, checks, score: score(checks) };
  } catch (e) {
    console.warn(`[${AI_READY_VERSION}] competitor failed`, e instanceof Error ? e.message : e);
    return null;
  }
}

/** "What Claude said today": Claude answers 3 shopper prompts from what it knows; is the brand named? */
export async function outsideCheck(brand: string, prompts: string[], now = new Date()): Promise<OutsideCheck | null> {
  const ps = prompts.map((p) => p.trim()).filter(Boolean).slice(0, 3);
  if (!brainOn() || !brand.trim() || !ps.length) return null;
  try {
    const res = await call(AI_READY_OUTSIDE_SYSTEM, ps.map((p, i) => `${i + 1}. ${p}`).join("\n"), Out, 1500);
    log("outside", res.usage);
    if (!res.parsed_output) return null;
    const answers = ps.map((prompt, i) => {
      const a = res.parsed_output!.answers[i] ?? { brands: [], note: "" };
      const brands = a.brands.map((b) => b.trim()).filter(Boolean).slice(0, 5);
      return { prompt, brands, note: a.note.slice(0, 200), named: brands.some((b) => brandNamed(brand, b)) || brandNamed(brand, a.note) };
    });
    return { at: now.toISOString(), brand, answers };
  } catch (e) {
    console.warn(`[${AI_READY_VERSION}] outside failed`, e instanceof Error ? e.message : e);
    return null;
  }
}
