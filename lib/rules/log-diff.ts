import { createHash } from "node:crypto";
import { logId } from "./log-history";
import type { LogEntry } from "./log-types";

/**
 * Daily listing snapshot diff (Rocco Logs). DataDoe's "Listings" table (amazon_listings_with_cogs, a current snapshot
 * per SKU, refreshed intraday) is exported once a day; each SKU's title, bullets, backend search terms, description,
 * price and status are compared with the last snapshot. Anything that changed is a log entry, whoever changed it
 * (Seller Central, a listing tool, a VA, Rocco). Daily, so a change and its undo on the same day can be missed.
 * The table has no A+ or image columns: those changes are logged only when Rocco makes them or a tool reports them.
 */
export interface ListingSnapRow {
  sku: string; asin?: string; title?: string; bullets: string[]; keywords?: string;
  /** Description is long: only a fingerprint and the first 160 characters are kept. */
  descHash?: string; descStart?: string;
  price?: number; currency?: string; status?: string;
}
export interface ListingSnap { at: string; rows: Record<string, ListingSnapRow> }

/** Columns exported (and nothing else). */
export const LISTING_COLS = ["sku", "child_asin", "item_name", "bullet_point_1", "bullet_point_2", "bullet_point_3", "bullet_point_4", "bullet_point_5", "generic_keyword", "product_description", "listing_price_value", "listing_price_currency", "listing_status"] as const;

export const MAX_SNAP_SKUS = 200;
const norm = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
const short = (v: string) => createHash("sha1").update(v).digest("hex").slice(0, 12);
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : undefined; };

/** Export rows → one snapshot row per SKU. Active listings first, then by SKU; at most MAX_SNAP_SKUS. */
export function snapRows(rows: Record<string, unknown>[], max = MAX_SNAP_SKUS): Record<string, ListingSnapRow> {
  const by = new Map<string, ListingSnapRow>();
  for (const r of rows) {
    const sku = norm(r.sku);
    if (!sku || by.has(sku)) continue;
    const desc = norm(r.product_description);
    by.set(sku, {
      sku, asin: norm(r.child_asin) || undefined, title: norm(r.item_name).slice(0, 500) || undefined,
      bullets: [1, 2, 3, 4, 5].map((i) => norm(r[`bullet_point_${i}`]).slice(0, 1000)).filter(Boolean),
      keywords: norm(r.generic_keyword).slice(0, 500) || undefined,
      ...(desc ? { descHash: short(desc), descStart: desc.slice(0, 160) } : {}),
      price: num(r.listing_price_value), currency: norm(r.listing_price_currency) || undefined, status: norm(r.listing_status) || undefined,
    });
  }
  const list = [...by.values()].sort((a, b) => Number(/^active$/i.test(b.status ?? "")) - Number(/^active$/i.test(a.status ?? "")) || a.sku.localeCompare(b.sku));
  return Object.fromEntries(list.slice(0, max).map((x) => [x.sku, x]));
}

type Field = "title" | "bullets" | "keywords" | "description" | "price" | "status";
const FIELD_LABEL: Record<Field, string> = { title: "title", bullets: "bullets", keywords: "backend search terms", description: "description", price: "price", status: "status" };

/** What changed between two snapshots, as log entries. No previous snapshot = baseline, nothing logged. */
export function diffListings(prev: ListingSnap | undefined, next: ListingSnap, ctx: { workspaceId: string; accountId: string }): LogEntry[] {
  if (!prev) return [];
  const out: LogEntry[] = [];
  for (const [sku, b] of Object.entries(next.rows)) {
    const a = prev.rows[sku];
    if (!a) continue; // new to the snapshot (or the cap moved): not a change we can vouch for
    const add = (field: Field, from: string | undefined, to: string | undefined, extra: Record<string, unknown> = {}) => out.push({
      id: logId("d", ctx.accountId, sku, field, short(from ?? ""), short(to ?? "")),
      workspaceId: ctx.workspaceId, accountId: ctx.accountId, at: next.at,
      area: field === "price" ? "price" : field === "status" ? "stock" : "listing",
      entity: `${sku} ${FIELD_LABEL[field]}`, entityId: sku, from, to, source: "snapshot_diff",
      raw: { field, asin: b.asin ?? a.asin, prevAt: prev.at, ...extra },
    });
    if ((a.title ?? "") !== (b.title ?? "") && b.title) add("title", a.title, b.title);
    if (a.bullets.join("\u0001") !== b.bullets.join("\u0001") && b.bullets.length) add("bullets", a.bullets.join(" • "), b.bullets.join(" • "), { fromList: a.bullets, toList: b.bullets });
    if ((a.keywords ?? "") !== (b.keywords ?? "")) add("keywords", a.keywords, b.keywords);
    if ((a.descHash ?? "") !== (b.descHash ?? "") && b.descHash) add("description", a.descStart, b.descStart);
    if (a.price != null && b.price != null && Math.abs(a.price - b.price) >= 0.005) add("price", a.price.toFixed(2), b.price.toFixed(2), { currency: b.currency ?? a.currency });
    if ((a.status ?? "") !== (b.status ?? "") && a.status && b.status) add("status", a.status, b.status);
  }
  return out;
}
