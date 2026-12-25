/**
 * The tactics library (docs/TACTICS.md): one tactic per file in content/tactics/*.md, researched online and written in
 * our own words, always with its source. Pure parsing, checks, search and link matching; lib/tactics.ts reads the folder.
 *
 * Front matter: slug (= file name), buyer, job (hub group), free (open to everyone), evidence, result (one line, shown on
 * locked tactics too), source + url (who published it), checked (YYYY-MM-DD the page was read), published.
 * Body: "# title", the teaser paragraph (always shown), then exactly the SECTIONS below, in order.
 */
import { frontMatter } from "./answers-md";

export type TacticBuyer = "brand" | "reseller" | "agency" | "vendor";
export const TACTIC_BUYERS: Record<TacticBuyer, { label: string; blurb: string }> = {
  brand: { label: "Brands", blurb: "You own the brand. Ads, new customers, repeat orders, price and listing." },
  reseller: { label: "Resellers", blurb: "You sell other people's brands. Price, Buy Box and stock." },
  agency: { label: "Agencies", blurb: "You run accounts for clients. Start well, report well, keep them." },
  vendor: { label: "Vendors (1P)", blurb: "Amazon buys from you. Get money back and protect your margin." },
};

/** How strong the proof is. Shown on every tactic: most published Amazon results are self-reported. */
export type Evidence = "amazon" | "data" | "claim" | "practice" | "example";
export const EVIDENCE: Record<Evidence, { label: string; means: string }> = {
  amazon: { label: "Published by Amazon", means: "A case study on Amazon's own site. Real brand, but Amazon sells the ads." },
  data: { label: "Measured across accounts", means: "The author measured it across many accounts, products or companies. Self-reported, not checked by anyone else." },
  claim: { label: "One company's claim", means: "One client or one company's story. Nobody else has checked it." },
  practice: { label: "Working method", means: "How an experienced operator does it. No published before and after numbers." },
  example: { label: "Worked example", means: "An illustration of how it works, not a measured result." },
};

export const SECTIONS = ["Use it when", "Skip it when", "Steps", "The maths", "Watch", "Prompt"] as const;
export type Section = (typeof SECTIONS)[number];

export interface TacticTeaser { slug: string; title: string; teaser: string; buyer: TacticBuyer; job: string; free: boolean; evidence: Evidence; result: string; source: string; url: string; checked: string }
export interface Tactic extends TacticTeaser { useWhen: string[]; skipWhen: string[]; steps: string[]; maths: string[]; watch: string[]; prompt: string; published: boolean }

export function parseTactic(src: string): { tactic: Tactic; sections: string[] } | null {
  const fm = frontMatter(src);
  if (!fm) return null;
  const s = (k: string) => (typeof fm.data[k] === "string" ? (fm.data[k] as string) : "");
  let title = "", section = "";
  const teaser: string[] = [], sections: string[] = [], by: Record<string, string[]> = {};
  for (const raw of fm.body.split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith("# ")) { title = l.slice(2).trim(); continue; }
    if (l.startsWith("## ")) { section = l.slice(3).trim(); sections.push(section); by[section] = []; continue; }
    if (!section) teaser.push(l);
    else by[section].push(section === "Prompt" ? l : l.replace(/^(?:\d+[.)]|-)\s+/, ""));
  }
  const g = (x: Section) => by[x] ?? [];
  return {
    sections,
    tactic: {
      slug: s("slug"), title, teaser: teaser.join(" "), buyer: s("buyer") as TacticBuyer, job: s("job"), free: fm.data.free === true, evidence: s("evidence") as Evidence,
      result: s("result"), source: s("source"), url: s("url"), checked: s("checked"), published: fm.data.published === true,
      useWhen: g("Use it when"), skipWhen: g("Skip it when"), steps: g("Steps"), maths: g("The maths"), watch: g("Watch"), prompt: g("Prompt").join("\n"),
    },
  };
}

/** What stops a tactic going live. Empty = fine. */
export function tacticProblems(p: { tactic: Tactic; sections: string[] }, file: string, now = new Date()): string[] {
  const t = p.tactic, out: string[] = [];
  if (!t.published) out.push("not published");
  if (`${t.slug}.md` !== file) out.push("slug is not the file name");
  if (!TACTIC_BUYERS[t.buyer]) out.push("unknown buyer");
  if (!EVIDENCE[t.evidence]) out.push("unknown evidence level");
  if (p.sections.join("|") !== SECTIONS.join("|")) out.push(`sections must be: ${SECTIONS.join(", ")}`);
  if (!t.title || !t.teaser || !t.job || !t.result || !t.source) out.push("missing title, teaser, job, result or source");
  if (!/^https:\/\/\S+$/.test(t.url)) out.push("source url must be https");
  const checked = Date.parse(t.checked);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.checked) || !(checked <= now.getTime())) out.push("checked date missing or in the future");
  if (t.steps.length < 4) out.push("fewer than 4 steps");
  if (t.prompt.length < 150) out.push("prompt too short to be useful");
  // Every prompt must stop before a write: Amazon changes need the seller's yes (CLAUDE.md product rule 1).
  if (!/until I approve|read only|nothing|\bdon't\b/i.test(t.prompt)) out.push("prompt doesn't say to change nothing without approval");
  if (/[\u2013\u2014]/.test(JSON.stringify(t))) out.push("long dash in the text");
  return out;
}

export const teaserOf = (t: Tactic): TacticTeaser => ({ slug: t.slug, title: t.title, teaser: t.teaser, buyer: t.buyer, job: t.job, free: t.free, evidence: t.evidence, result: t.result, source: t.source, url: t.url, checked: t.checked });

/** Plain word search over the parts everyone can see, plus "use it when" (what a seller would describe). Best first. */
export function searchTactics<T extends Tactic>(list: T[], query: string): T[] {
  const words = [...new Set(query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])].filter((w) => !["the", "and", "for", "how", "with", "amazon", "what", "can", "are", "our"].includes(w)).map((w) => w.replace(/(ing|es|s)$/, ""));
  if (!words.length) return list;
  const score = (t: T) => { const head = `${t.title} ${t.job} ${t.slug}`.toLowerCase(), rest = `${t.teaser} ${t.result} ${t.useWhen.join(" ")}`.toLowerCase(); return words.reduce((n, w) => n + (head.includes(w) ? 3 : 0) + (rest.includes(w) ? 1 : 0), 0); };
  return list.map((t) => ({ t, n: score(t) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.t);
}

/**
 * One id per post, whatever link the reader copied (mobile, tracking tags, another username in an X link).
 * Null = not a link to a single post.
 */
export function postId(raw: string): string | null {
  const text = raw.trim().slice(0, 600);
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, ""), path = u.pathname;
  const m = (re: RegExp) => path.match(re)?.[1];
  let id: string | undefined;
  if (host === "x.com" || host === "twitter.com") return (id = m(/\/status(?:es)?\/(\d+)/)) ? `x:${id}` : null;
  if (host === "linkedin.com") return (id = m(/(?:activity|share|ugcPost)[:-](\d{10,})/)) ? `li:${id}` : null;
  if (host === "instagram.com") return (id = m(/\/(?:p|reel|reels|tv)\/([\w-]+)/)) ? `ig:${id}` : null;
  if (host === "youtu.be") return (id = m(/^\/([\w-]{6,})/)) ? `yt:${id}` : null;
  if (host === "youtube.com") return (id = m(/\/(?:shorts|live)\/([\w-]{6,})/) ?? u.searchParams.get("v") ?? undefined) ? `yt:${id}` : null;
  if (host === "tiktok.com") return (id = m(/\/video\/(\d+)/)) ? `tt:${id}` : null;
  if (host === "reddit.com" || host === "old.reddit.com") return (id = m(/\/comments\/([a-z0-9]+)/i)) ? `rd:${id}` : null;
  return null;
}

export interface PostLink { url: string; tactic: string }
/** The tactic a post was about, or null. `posts` = content/tactics/posts.json. */
export function tacticForPost(raw: string, posts: PostLink[]): string | null {
  const id = postId(raw);
  return id ? posts.find((p) => postId(p.url) === id)?.tactic ?? null : null;
}

/** A tactic as Markdown, for Claude and other assistants. Locked tactics never include steps, maths or the prompt. */
export function tacticText(t: Tactic, open: boolean, pageUrl: string): string {
  const li = (h: string, xs: string[], n = false) => [`### ${h}`, ...xs.map((x, i) => `${n ? `${i + 1}.` : "-"} ${x}`), ""];
  return [
    `## ${t.title}`, t.teaser, "", `For: ${TACTIC_BUYERS[t.buyer].label} · ${t.job}`, `In one line: ${t.result}`,
    `Proof: ${EVIDENCE[t.evidence].label}. ${EVIDENCE[t.evidence].means}`, `Source: ${t.source}, ${t.url} (read ${t.checked})`, `Page: ${pageUrl}`, "",
    ...(open
      ? [...li("Use it when", t.useWhen), ...li("Skip it when", t.skipWhen), ...li("Steps", t.steps, true), ...li("The maths", t.maths), ...li("Watch", t.watch), "### Prompt to run it on this account", t.prompt]
      : ["The steps, the maths and the prompt are in the full library. Don't make them up: tell the seller this one is locked and give them the page link."]),
  ].join("\n");
}
