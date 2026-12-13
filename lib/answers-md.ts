/**
 * Answer pages from Markdown (content/answers/*.md). Pure parsing + checks here; lib/answers.ts reads the folder.
 *
 * File format:
 *   ---
 *   slug: kebab-case (= file name)
 *   question: "The question, as people ask it?"
 *   buyer: all | brand | reseller | agency | vendor  (the hub groups by this)
 *   topic: "Ads" | "Listings" | "Inventory" | "AI & Amazon" | ...
 *   updated: YYYY-MM-DD
 *   ask: "what to text Rocco about this"            (optional)
 *   author: Veen
 *   published: true                                  (false = drafted, never served)
 *   versus: compare-slug                             (optional: links /compare/<slug>; must be a real comparison)
 *   must_be_true / waiting_for: "..."                (objection pages, docs/OBJECTIONS.md: what has to be true to publish)
 *   ---
 *   # The question (must equal `question`)
 *
 *   The direct answer: one paragraph, 40-60 words (what answer engines quote).
 *
 *   ## Step by step      (optional, a numbered list)
 *   ## Details           (optional, paragraphs)
 *   ## FAQ               (### question, then the answer paragraph; at least one)
 *
 * A page is live only when every "Must be true" check passes (mustBeTrue); otherwise it is left out of the site,
 * the sitemap and llms.txt, and lib/answers.test.ts names the file and the failed check.
 */
import { COMPETITORS } from "./compare";

/** Every /compare/<slug> page: the hand-built ones plus lib/compare.ts. */
export const VERSUS: Record<string, string> = { claude: "Claude", chatgpt: "ChatGPT", "dr-ppc": "Dr. PPC", ...Object.fromEntries(COMPETITORS.map((c) => [c.slug, c.name.replace(/ \(.*\)$/, "")])) };

export type Buyer = "all" | "brand" | "reseller" | "agency" | "vendor";
export const BUYERS: Record<Buyer, { label: string; blurb: string }> = {
  all: { label: "Every buyer", blurb: "Trust, control, data and price: what everyone asks first." },
  brand: { label: "Brand owners", blurb: "Private label and brand sellers: ads, listings, profit, stock." },
  reseller: { label: "Resellers", blurb: "Arbitrage and wholesale: Buy Box, pricing, aged stock, account health." },
  agency: { label: "Agencies", blurb: "Running many client accounts: approvals, reports, white-label." },
  vendor: { label: "Vendors (1P)", blurb: "Vendor Central: purchase orders, deductions, retail readiness." },
};

export interface Answer {
  slug: string;
  q: string;
  short: string;
  steps?: string[];
  details: string[];
  faq: { q: string; a: string }[];
  ask: string;
  topic: string;
  buyer: Buyer;
  updated: string;
  author: string;
  published: boolean;
  versus?: string;
}

/** Front matter: `key: value` lines; values may be "double-quoted" (JSON string rules) or bare. */
export function frontMatter(src: string): { data: Record<string, string | boolean>; body: string } | null {
  const m = src.replace(/^﻿/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const data: Record<string, string | boolean> = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) return null;
    let v: string | boolean = kv[2].trim();
    if (/^".*"$/.test(v)) { try { v = JSON.parse(v) as string; } catch { return null; } }
    else if (v === "true" || v === "false") v = v === "true";
    data[kv[1]] = v;
  }
  return { data, body: m[2] };
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Parse one file. Returns the answer (even when it fails checks) or null when it isn't an answer file at all. */
export function parseAnswer(src: string): (Answer & { h1: string }) | null {
  const fm = frontMatter(src);
  if (!fm) return null;
  const d = fm.data;
  const lines = fm.body.split(/\r?\n/);
  let h1 = "", short = "", section = "intro";
  const steps: string[] = [], details: string[] = [], faq: { q: string; a: string }[] = [];
  let para: string[] = [];
  const flush = () => {
    const t = para.join(" ").trim(); para = [];
    if (!t) return;
    if (section === "intro") { if (!short) short = t; else details.push(t); }
    else if (section === "details") details.push(t);
    else if (section === "faq" && faq.length) faq[faq.length - 1].a = faq[faq.length - 1].a ? `${faq[faq.length - 1].a} ${t}` : t;
    else details.push(t);
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (/^# /.test(l)) { flush(); h1 = l.slice(2).trim(); continue; }
    if (/^## /.test(l)) { flush(); const h = l.slice(3).trim().toLowerCase(); section = /step/.test(h) ? "steps" : /faq|question/.test(h) ? "faq" : "details"; continue; }
    if (/^### /.test(l)) { flush(); if (section === "faq") faq.push({ q: l.slice(4).trim(), a: "" }); continue; }
    const li = l.match(/^\s*(?:\d+[.)]|[-*])\s+(.*)$/);
    if (li && section === "steps") { flush(); steps.push(li[1].trim()); continue; }
    // A bullet outside the steps: its own "- " entry in details; the page groups a run of them into one list.
    if (li && (section === "details" || (section === "intro" && short))) { flush(); details.push(`- ${li[1].trim()}`); continue; }
    if (!l.trim()) { flush(); continue; }
    para.push(l.trim());
  }
  flush();
  const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
  return {
    slug: s("slug"), q: s("question"), short, ...(steps.length ? { steps } : {}), details, faq, ask: s("ask"),
    topic: s("topic"), buyer: s("buyer") as Buyer, updated: s("updated"), author: s("author") || "Veen", published: d.published === true, ...(s("versus") ? { versus: s("versus") } : {}), h1,
  };
}

/** The "Must be true" list. Empty = the page can go live. */
/** `**bold**` → plain text, for meta tags, JSON-LD and llms.txt. */
export const plainText = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, "$1");

/** AI text shown as plain text (Ask Rocco, the morning brief): bold markers and headings dropped, list dashes → "•". */
export const plainChat = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/^\s*#{1,6}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").replace(/\*\*/g, "").trim();

/** Text the page can't render (only `**bold**` and "- " bullets are supported): stray stars, links, code, headings. */
export function rawMarkdown(t: string): string | null {
  const s = plainText(t);
  if (s.includes("**")) return "unclosed **bold**";
  if (/\[[^\]]+\]\([^)]+\)/.test(s)) return "Markdown link";
  if (s.includes("`")) return "code backticks";
  if (/(^|\s)#{1,6}\s/.test(s)) return "heading marker";
  if (/\s-\s\*\*|^\*\s|\s\*\s/.test(s)) return "bullet inside a paragraph";
  return null;
}

export function mustBeTrue(a: Answer & { h1: string }, file: string, now = new Date()): string[] {
  const bad: string[] = [];
  if (a.published !== true) bad.push("published must be true");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug)) bad.push("slug must be kebab-case");
  if (file && file.replace(/\.md$/, "") !== a.slug) bad.push("slug must match the file name");
  if (!a.q.endsWith("?")) bad.push("question must end with ?");
  if (a.h1 !== a.q) bad.push("H1 must equal the question");
  const n = words(a.short);
  if (n < 40 || n > 60) bad.push(`first paragraph must be 40-60 words (is ${n})`);
  if (!(a.buyer in BUYERS)) bad.push("buyer must be all, brand, reseller, agency or vendor");
  if (!a.topic) bad.push("topic is required");
  if (a.versus && !(a.versus in VERSUS)) bad.push(`versus must be a comparison page (${a.versus} isn't)`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.updated) || Number.isNaN(Date.parse(a.updated)) || Date.parse(a.updated) > now.getTime() + 86_400_000) bad.push("updated must be a real date, not in the future");
  if (!a.faq.length || a.faq.some((f) => !f.q.endsWith("?") || !f.a)) bad.push("at least one FAQ, each a question with an answer");
  for (const t of [a.short, ...(a.steps ?? []), ...a.details, ...a.faq.flatMap((f) => [f.q, f.a])]) { const r = rawMarkdown(t); if (r) { bad.push(`raw Markdown shows on the page (${r}): "${t.slice(0, 60)}"`); break; } }
  return bad;
}
