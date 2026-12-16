import { randomBytes, randomUUID } from "node:crypto";
import type { Creative } from "./creative";
import type { Workspace } from "./store/types";

/**
 * Share for review (Dec 16, Praveen: "people want to share it with teams so they can review copy, images etc and send
 * back updates"). The seller makes one link for a product: its title, bullets, search terms and the images Rocco made.
 * Anyone with the link sees them, downloads them and leaves comments on each part; the seller reads the comments in
 * the studio and on the same page. The 24-hex key in the link is the only access. Nothing on it touches Amazon.
 */

export interface ReviewComment { id: string; at: string; name: string; target: string; text: string; done?: boolean }
export interface Review {
  key: string; at: string; updatedAt: string; account: string; sku: string; asin?: string; name: string;
  copy: { title: string; bullets: string[]; searchTerms: string };
  /** Creative ids shown on the page, in order. */
  items: string[];
  comments: ReviewComment[];
}

export const MAX_REVIEWS = 40;
export const MAX_COMMENTS = 300;
export const isReviewKey = (k: string) => /^[0-9a-f]{24}$/.test(k);
export const reviewPath = (wsId: string, key: string) => `/review/${wsId}/${key}`;

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);

/** The images to show: every made, non-failed image for this product, newest first per slot, listing then A+. */
export function reviewItems(creatives: Creative[], account: string, sku: string): string[] {
  const mine = creatives.filter((c) => c.account === account && c.sku === sku && c.status !== "failed" && c.images.length);
  const seen = new Set<string>();
  const out: Creative[] = [];
  for (const c of [...mine].sort((a, b) => b.at.localeCompare(a.at))) {
    const k = `${c.kind}:${c.concept.slot}`;
    if (seen.has(k)) continue;
    seen.add(k); out.push(c);
  }
  const order = (c: Creative) => (c.kind === "listing" ? 0 : 1);
  return out.sort((a, b) => order(a) - order(b) || String(a.concept.slot).localeCompare(String(b.concept.slot), undefined, { numeric: true })).map((c) => c.id);
}

/** Make or refresh the product's review link (one per product: sharing again keeps the link and its comments). */
export function upsertReview(ws: Workspace, o: { account: string; sku: string; asin?: string; name: string; title: string; bullets: string | string[]; searchTerms?: string }): Review {
  ws.reviews ??= [];
  const now = new Date().toISOString();
  const bullets = (Array.isArray(o.bullets) ? o.bullets : String(o.bullets ?? "").split(/\n+/)).map((b) => clean(b, 600)).filter(Boolean).slice(0, 10);
  const copy = { title: clean(o.title, 300), bullets, searchTerms: clean(o.searchTerms, 300) };
  const items = reviewItems(ws.amazon?.creatives ?? [], o.account, o.sku);
  let r = ws.reviews.find((x) => x.account === o.account && x.sku === o.sku);
  if (r) Object.assign(r, { updatedAt: now, name: clean(o.name, 120) || r.name, copy, items, asin: o.asin ?? r.asin });
  else {
    r = { key: randomBytes(12).toString("hex"), at: now, updatedAt: now, account: o.account, sku: o.sku, asin: o.asin, name: clean(o.name, 120) || o.sku, copy, items, comments: [] };
    ws.reviews.unshift(r);
    ws.reviews = ws.reviews.slice(0, MAX_REVIEWS);
  }
  return r;
}

/** A reviewer's comment. Returns an error message, or the comment. */
export function addComment(r: Review, o: { name?: unknown; target?: unknown; text?: unknown }): ReviewComment | string {
  const text = clean(o.text, 2000);
  if (text.length < 2) return "Write a comment first.";
  if (r.comments.length >= MAX_COMMENTS) return "This review is full. Ask the seller for a new link.";
  const target = clean(o.target, 80) || "general";
  const okTarget = ["general", "title", "bullets", "terms"].includes(target) || r.items.includes(target);
  const c: ReviewComment = { id: randomUUID(), at: new Date().toISOString(), name: clean(o.name, 60) || "Team", target: okTarget ? target : "general", text };
  r.comments.push(c);
  return c;
}
