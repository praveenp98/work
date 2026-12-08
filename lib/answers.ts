/**
 * AEO answers: one question per page, the direct answer first (what AI answer engines and "People also ask" quote),
 * then steps, details and an FAQ. Source: Markdown files in content/answers/ (format and checks in lib/answers-md.ts;
 * moved from TypeScript on Dec 7). Rendered at /answers/[slug] (server-rendered, FAQPage + QAPage + HowTo JSON-LD,
 * Organization and Person), grouped by buyer on /answers, listed in the sitemap and llms.txt.
 * Only pages that pass every "Must be true" check are live. Keep answers factual and conservative.
 * Read at build time (the pages, sitemap and llms.txt are static); next.config.ts traces content/answers too.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mustBeTrue, parseAnswer, type Answer } from "./answers-md";

export type { Answer, Buyer } from "./answers-md";
export { BUYERS } from "./answers-md";

export const ANSWERS_DIR = join(process.cwd(), "content", "answers");

export interface AnswerFile { file: string; answer: Answer | null; problems: string[] }

/** Every file in content/answers with what's wrong with it (tests and the build use this). */
export function readAnswerFiles(dir = ANSWERS_DIR, now = new Date()): AnswerFile[] {
  let files: string[] = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith(".md")).sort(); } catch { return []; }
  return files.map((file) => {
    const a = parseAnswer(readFileSync(join(dir, file), "utf8"));
    if (!a) return { file, answer: null, problems: ["no front matter"] };
    const { h1, ...answer } = a; void h1;
    return { file, answer, problems: mustBeTrue(a, file, now) };
  });
}

/** Live answers: published and passing every check, newest first within each file order. */
export const ANSWERS: Answer[] = readAnswerFiles().filter((f) => f.answer && !f.problems.length).map((f) => f.answer!);

export const answerBySlug = (s: string) => ANSWERS.find((a) => a.slug === s);
