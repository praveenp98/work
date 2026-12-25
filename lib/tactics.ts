/** Reads content/tactics (format and checks: lib/tactics-md.ts). Server only. Never pass a whole Tactic to a locked page. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { hasAccess } from "./access";
import { readLink, signLink } from "./agency/links";
import type { Workspace } from "./store/types";
import { parseTactic, tacticForPost, tacticProblems, type PostLink, type Tactic } from "./tactics-md";
import { tierOf } from "./tier";

export const TACTICS_DIR = join(process.cwd(), "content", "tactics");

export function readTacticFiles(dir = TACTICS_DIR, now = new Date()): { file: string; tactic: Tactic | null; problems: string[] }[] {
  let files: string[] = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith(".md")).sort(); } catch { return []; }
  return files.map((file) => {
    const p = parseTactic(readFileSync(join(dir, file), "utf8"));
    return p ? { file, tactic: p.tactic, problems: tacticProblems(p, file, now) } : { file, tactic: null, problems: ["no front matter"] };
  });
}

/** Live tactics, free ones first. */
export const TACTICS: Tactic[] = readTacticFiles().filter((f) => f.tactic && !f.problems.length).map((f) => f.tactic!).sort((a, b) => Number(b.free) - Number(a.free));
export const tacticBySlug = (slug: string) => TACTICS.find((t) => t.slug === slug);

/** Our posts and the tactic each one opens. Add a line when a post goes out (docs/TACTICS.md). */
export const POSTS: PostLink[] = (() => { try { return JSON.parse(readFileSync(join(TACTICS_DIR, "posts.json"), "utf8")) as PostLink[]; } catch { return []; } })();

/** "Paste the link you came from" → the page that opens that one tactic, or null when it isn't one of our posts. */
export function unlockPath(link: string, posts = POSTS): string | null {
  const t = tacticBySlug(tacticForPost(link, posts) ?? "");
  if (!t) return null;
  if (t.free) return `/tactics/${t.slug}`;
  const k = signLink("tactic", { ws: t.slug, v: 1 });
  return k && `/tactics/${t.slug}?k=${encodeURIComponent(k)}`;
}

/** Can this visitor read the whole tactic? `k` = the key from unlockPath. */
export const openWithKey = (t: Tactic, k?: string | null) => t.free || readLink("tactic", k)?.ws === t.slug;
/** Has this team bought the library, or does its plan include it (Hire Rocco, Rocco Agency)? */
export const hasLibrary = (ws?: Workspace | null, now = new Date()) =>
  !!ws && ((ws.tactics ?? []).some((x) => new Date(x.until) > now) || (hasAccess(ws, now) && ["full", "agency"].includes(tierOf(ws))));
/** On the site and in the connector: free for everyone, everything for teams with the library. */
export const openForWorkspace = (t: Tactic, ws?: Workspace | null) => t.free || hasLibrary(ws);
