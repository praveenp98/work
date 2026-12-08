/**
 * Veen, the founder, and Rocco's first case study (Dec 8). Veen has run Amazon accounts for seven years, still does it
 * as a day job, and uses Rocco on that account every morning (Praveen, Dec 8).
 *
 * Photo: drop a square photo at public/veen.jpg (at least 400×400). Until it's there, a round "V" shows instead
 * (photoUrl() checks the file at build time).
 *
 * Case study: stays hidden (CASE.published = false) until every number below is real, measured from Rocco's change
 * log on the account, and the brand owner has OK'd showing them (named or anonymous). lib/founder.test.ts refuses to
 * publish with a missing number, a missing screenshot or no permission recorded. What to send: docs/CASE-STUDY.md.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

export const FOUNDER = {
  name: "Veen",
  years: 7,
  x: "https://x.com/veenonx",
  instagram: "https://instagram.com/veenonig",
  line: "I've run Amazon accounts for seven years, and I still do it every morning as my day job. Rocco is the tool I built for that job, and I use it on that account every day.",
  photo: "/veen.jpg",
};

/** The photo's URL when the file is in public/, otherwise null (the page shows a round "V"). */
export const photoUrl = (dir = join(process.cwd(), "public")) => (existsSync(join(dir, FOUNDER.photo.slice(1))) ? FOUNDER.photo : null);

export interface CaseStat { value: string; label: string; detail: string }

export interface CaseStudy {
  published: boolean;
  /** How the account is named on the page: the brand's name if they agreed, or a description ("a US home and kitchen brand"). */
  account: string;
  /** Who agreed to showing these numbers, and when (required to publish). */
  permission: string;
  period: string;           // e.g. "Nov 1 – Dec 7, 2026"
  headline: string;         // one sentence, the main result
  stats: CaseStat[];        // 3-4, each from the change log
  screenshots: { src: string; alt: string }[]; // files in public/case/
  quote?: string;
  waiting_for: string;
}

export const CASE: CaseStudy = {
  published: false,
  account: "an Amazon brand Veen manages as a day job",
  permission: "Anonymous: the brand is never named (Praveen, Dec 8)",
  period: "",
  headline: "",
  stats: [],
  screenshots: [],
  waiting_for: "3-4 real numbers from Rocco's change log on Veen's account (prompt in docs/CASE-STUDY.md) and 2-3 change log screenshots in public/case/ with no brand, ASIN or product names",
};

/** What must be true before the case study shows. Empty = publish. */
export function caseProblems(c: CaseStudy, dir = join(process.cwd(), "public")): string[] {
  const bad: string[] = [];
  if (!c.published) bad.push("published must be true");
  if (!c.account.trim()) bad.push("account must be named or described");
  if (!c.permission.trim()) bad.push("permission from the brand owner must be recorded");
  if (!c.period.trim()) bad.push("period is required");
  if (!c.headline.trim()) bad.push("headline is required");
  if (c.stats.length < 3 || c.stats.some((s) => !/\d/.test(s.value) || !s.label || !s.detail)) bad.push("at least 3 stats, each with a number, a label and where it came from");
  if (!c.screenshots.length || c.screenshots.some((s) => !s.alt || !existsSync(join(dir, s.src.replace(/^\//, ""))))) bad.push("at least one screenshot, each file present in public/ with alt text");
  return bad;
}

export const caseLive = () => caseProblems(CASE).length === 0;
