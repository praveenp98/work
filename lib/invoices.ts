import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { brainOn } from "./brain";
import type { ProductProfit } from "./profit";
import { INVOICE_SYSTEM, INVOICE_VERSION } from "./prompts/invoice";
import { supabaseEnv } from "./store";

/**
 * Invoice vault (Rocco Reseller, every paid plan): the seller uploads supplier invoices and retail receipts, Claude
 * copies the facts off each one, Rocco matches the lines to the seller's own products and shows, per ASIN, whether
 * the invoices cover what sold. When Amazon asks for invoices (Product Authenticity, Account Health), the seller
 * downloads one ready pack per ASIN and uploads it in Seller Central themselves.
 *
 * Rocco never logs into a retailer or supplier account and never holds those passwords (docs/DECISIONS.md, Dec 8).
 * Files live in a PRIVATE Supabase bucket "invoices" and are only served back through /api/w/invoices/file to the
 * workspace that uploaded them. They are kept until the seller deletes them: Amazon can ask for invoices from the
 * last 365 days, so the 24-hour rule for report uploads does not apply here (decided Dec 8).
 */

export interface InvoiceItem {
  title: string;
  qty: number;
  unitPrice: number;
  upc: string;
  /** The seller's ASIN this line is for (null = not matched yet). */
  asin: string | null;
  matchedBy?: "auto" | "you";
}
export interface Invoice {
  id: string;
  account: string;
  at: string; // uploaded
  by: string;
  file: { path: string; type: string; name: string; size: number };
  status: "read" | "failed";
  /** Why reading failed, in plain words. */
  error?: string;
  supplier: string;
  supplierAddress: string;
  buyer: string;
  buyerAddress: string;
  date: string; // YYYY-MM-DD, "" when not printed
  orderNo: string;
  total: number;
  currency: string;
  items: InvoiceItem[];
}

export const INVOICE_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const INVOICE_MAX_BYTES = 10_000_000;
export const INVOICE_MAX_KEPT = 400;
/** Amazon asks for invoices dated within the last 365 days. */
export const INVOICE_WINDOW_DAYS = 365;

// ── Matching invoice lines to the seller's products ────────────────────────────────────────────────────────
const STOP = new Set(["the", "and", "for", "with", "of", "in", "to", "a", "an", "by", "pack", "count", "ct", "pcs", "piece", "pieces", "set", "new", "oz", "fl", "ml", "lb", "lbs", "g", "kg", "inch", "in", "x"]);
export function tokens(s: string): string[] {
  return [...new Set(s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((t) => t.length >= 2 && !STOP.has(t)))];
}
/** Share of the shorter title's words found in the other (0..1). */
export function titleScore(a: string, b: string): number {
  const ta = tokens(a), tb = new Set(tokens(b));
  if (!ta.length || !tb.size) return 0;
  const hit = ta.filter((t) => tb.has(t)).length;
  return hit < 2 ? 0 : hit / Math.min(ta.length, tb.size);
}
/** Best product for one invoice line, or null when nothing is clearly it (no guessing between two close ones). */
export function matchLine(title: string, products: Pick<ProductProfit, "asin" | "title">[]): string | null {
  const scored = products.filter((p) => p.asin && p.title).map((p) => ({ asin: p.asin, s: titleScore(title, p.title) })).sort((x, y) => y.s - x.s);
  const [first, second] = scored;
  if (!first || first.s < 0.6) return null;
  if (second && second.asin !== first.asin && first.s - second.s < 0.15) return null;
  return first.asin;
}
/** Fill `asin` on lines not matched by the seller. Lines the seller matched by hand are kept. */
export function matchItems(items: InvoiceItem[], products: Pick<ProductProfit, "asin" | "title">[]): InvoiceItem[] {
  return items.map((i) => (i.matchedBy === "you" ? i : (() => { const asin = matchLine(i.title, products); return { ...i, asin, matchedBy: asin ? ("auto" as const) : undefined }; })()));
}

// ── What Amazon looks for on an invoice ───────────────────────────────────────────────────────────────────
const daysAgo = (date: string, now: Date) => (now.getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000;
/** Plain-words problems that make Amazon likely to reject this invoice. Empty = looks complete. */
export function invoiceProblems(inv: Invoice, now = new Date()): string[] {
  if (inv.status === "failed") return [inv.error || "I couldn't read this file."];
  const out: string[] = [];
  if (!inv.supplier) out.push("No supplier name on it.");
  if (!inv.supplierAddress) out.push("No supplier address on it. Amazon wants the seller's name and address on the invoice.");
  if (!inv.buyer) out.push("No buyer name on it. Amazon wants your name or business name, matching your Seller Central account.");
  if (!inv.buyerAddress) out.push("No buyer address on it.");
  if (!inv.date) out.push("No date on it.");
  else if (daysAgo(inv.date, now) > INVOICE_WINDOW_DAYS) out.push("Older than 365 days. Amazon usually only accepts invoices from the last 365 days.");
  if (!inv.items.length) out.push("No product lines with quantities.");
  else if (!inv.items.some((i) => i.asin)) out.push("None of the lines are matched to your products yet.");
  return out;
}
export const inWindow = (inv: Invoice, now = new Date()) => !!inv.date && daysAgo(inv.date, now) <= INVOICE_WINDOW_DAYS && daysAgo(inv.date, now) >= -2;

// ── Coverage per ASIN ─────────────────────────────────────────────────────────────────────────────────────
export interface Coverage {
  asin: string;
  title: string;
  sku: string;
  /** Units sold in the last 30 days (what Rocco can see). */
  sold30: number;
  /** Units on invoices dated within the last 365 days. */
  invoiced: number;
  invoices: number;
  status: "none" | "short" | "covered";
  /** Units sold in 30 days that no invoice covers yet. */
  gap: number;
}
/** One row per product that sold or has invoices; worst first (no invoices, then short, then covered). */
export function coverage(invoices: Invoice[], products: Pick<ProductProfit, "asin" | "title" | "sku" | "units">[], now = new Date()): Coverage[] {
  const by = new Map<string, Coverage>();
  for (const p of products) {
    if (!p.asin) continue;
    const c = by.get(p.asin) ?? { asin: p.asin, title: p.title, sku: p.sku, sold30: 0, invoiced: 0, invoices: 0, status: "none" as const, gap: 0 };
    c.sold30 += Math.max(0, p.units || 0);
    by.set(p.asin, c);
  }
  for (const inv of invoices) {
    if (inv.status !== "read" || !inWindow(inv, now)) continue;
    const seen = new Set<string>();
    for (const i of inv.items) {
      if (!i.asin) continue;
      const c = by.get(i.asin) ?? { asin: i.asin, title: i.title, sku: "", sold30: 0, invoiced: 0, invoices: 0, status: "none" as const, gap: 0 };
      c.invoiced += Math.max(0, i.qty || 0);
      if (!seen.has(i.asin)) { c.invoices += 1; seen.add(i.asin); }
      by.set(i.asin, c);
    }
  }
  const rank = { none: 0, short: 1, covered: 2 } as const;
  return [...by.values()]
    .filter((c) => c.sold30 > 0 || c.invoiced > 0)
    .map((c) => ({ ...c, status: c.invoiced === 0 ? ("none" as const) : c.invoiced < c.sold30 ? ("short" as const) : ("covered" as const), gap: Math.max(0, c.sold30 - c.invoiced) }))
    .sort((a, b) => rank[a.status] - rank[b.status] || b.gap - a.gap || b.sold30 - a.sold30);
}

/** Invoices that go in one ASIN's pack: read, dated within 365 days, with a line for that ASIN; newest first. */
export function packInvoices(invoices: Invoice[], asin: string, now = new Date()): Invoice[] {
  return invoices.filter((i) => i.status === "read" && inWindow(i, now) && i.items.some((x) => x.asin === asin)).sort((a, b) => b.date.localeCompare(a.date));
}

// ── Reading an invoice with Claude ────────────────────────────────────────────────────────────────────────
const Read = z.object({
  isPurchaseDocument: z.boolean(),
  readable: z.boolean(),
  supplier: z.string(),
  supplierAddress: z.string(),
  buyer: z.string(),
  buyerAddress: z.string(),
  date: z.string(),
  orderNo: z.string(),
  total: z.number(),
  currency: z.string(),
  items: z.array(z.object({ title: z.string(), qty: z.number(), unitPrice: z.number(), upc: z.string() })),
});
export type InvoiceRead = z.infer<typeof Read>;

const clip = (s: unknown, n: number) => String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
/** Clean what the model returned (pure; tested). */
export function cleanRead(r: InvoiceRead): Omit<Invoice, "id" | "account" | "at" | "by" | "file" | "status"> & { problem: string | null } {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date.trim()) && !Number.isNaN(new Date(r.date.trim()).getTime()) ? r.date.trim() : "";
  const items = r.items
    .map((i) => ({ title: clip(i.title, 200), qty: Math.max(0, Math.round(Number(i.qty) || 0)), unitPrice: Math.max(0, Number(i.unitPrice) || 0), upc: String(i.upc ?? "").replace(/\D/g, "").slice(0, 14), asin: null }))
    .filter((i) => i.title && i.qty > 0)
    .slice(0, 200);
  const problem = !r.isPurchaseDocument ? "This doesn't look like an invoice or receipt for goods." : !r.readable ? "I couldn't read this clearly. Upload a sharper scan or the original PDF." : null;
  return {
    supplier: clip(r.supplier, 120), supplierAddress: clip(r.supplierAddress, 240), buyer: clip(r.buyer, 120), buyerAddress: clip(r.buyerAddress, 240),
    date, orderNo: clip(r.orderNo, 60), total: Math.max(0, Number(r.total) || 0), currency: /^[A-Z]{3}$/.test(r.currency.trim().toUpperCase()) ? r.currency.trim().toUpperCase() : "",
    items, problem,
  };
}

let client: Anthropic | null = null;
/** Claude copies the facts off one invoice (PDF or photo). Null when Claude isn't configured or the call fails. */
export async function readInvoice(bytes: ArrayBuffer, type: string): Promise<InvoiceRead | null> {
  if (!brainOn()) return null;
  const data = Buffer.from(bytes).toString("base64");
  const doc = type === "application/pdf"
    ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
    : ({ type: "image", source: { type: "base64", media_type: type as "image/jpeg" | "image/png", data } } as const);
  try {
    const res = await (client ??= new Anthropic()).beta.messages.parse({
      model: "claude-opus-5-5", max_tokens: 6000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Read) },
      system: [{ type: "text", text: INVOICE_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: [doc, { type: "text", text: "Copy the facts off this document." }] }],
    });
    console.info(`[ai] ${INVOICE_VERSION} in=${res.usage?.input_tokens ?? 0} out=${res.usage?.output_tokens ?? 0}`);
    if (res.stop_reason === "refusal" || !res.parsed_output) return null;
    return res.parsed_output;
  } catch (e) {
    console.error("[invoice] read failed", (e as Error).message);
    return null;
  }
}

// ── Private file storage ──────────────────────────────────────────────────────────────────────────────────
export const INVOICE_BUCKET = "invoices";
const g = globalThis as unknown as { __roccoInvoiceFiles?: Map<string, { bytes: Uint8Array; type: string }> };
const mem = () => (g.__roccoInvoiceFiles ??= new Map());
const extOf = (t: string) => (t === "application/pdf" ? "pdf" : t.includes("png") ? "png" : "jpg");
const auth = (key: string) => ({ Authorization: `Bearer ${key}`, apikey: key });

async function ensureBucket(url: string, key: string) {
  await fetch(`${url}/storage/v1/bucket`, { method: "POST", headers: { ...auth(key), "content-type": "application/json" }, body: JSON.stringify({ id: INVOICE_BUCKET, name: INVOICE_BUCKET, public: false, file_size_limit: INVOICE_MAX_BYTES, allowed_mime_types: [...INVOICE_TYPES] }) }).catch(() => null);
}
const base = () => { const { url, key } = supabaseEnv(); return url && key ? { url: url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, ""), key } : null; };

/** Save the file privately. Returns its path, or null. Memory when Supabase isn't configured (dev, tests). */
export async function saveInvoiceFile(wsId: string, bytes: ArrayBuffer, type: string): Promise<string | null> {
  const path = `${wsId.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64)}/${randomUUID()}.${extOf(type)}`;
  const b = base();
  if (!b) { mem().set(path, { bytes: new Uint8Array(bytes), type }); return path; }
  const put = () => fetch(`${b.url}/storage/v1/object/${INVOICE_BUCKET}/${path}`, { method: "POST", headers: { ...auth(b.key), "content-type": type, "x-upsert": "false" }, body: new Blob([new Uint8Array(bytes)], { type }) }).catch(() => null);
  let r = await put();
  if (r && !r.ok && [400, 404].includes(r.status)) { await ensureBucket(b.url, b.key); r = await put(); }
  return r?.ok ? path : null;
}
export async function loadInvoiceFile(path: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const b = base();
  if (!b) return mem().get(path) ?? null;
  const r = await fetch(`${b.url}/storage/v1/object/${INVOICE_BUCKET}/${path}`, { headers: auth(b.key), cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return { bytes: new Uint8Array(await r.arrayBuffer()), type: r.headers.get("content-type") ?? "application/octet-stream" };
}
export async function deleteInvoiceFile(path: string): Promise<void> {
  const b = base();
  if (!b) { mem().delete(path); return; }
  await fetch(`${b.url}/storage/v1/object/${INVOICE_BUCKET}`, { method: "DELETE", headers: { ...auth(b.key), "content-type": "application/json" }, body: JSON.stringify({ prefixes: [path] }) }).catch(() => null);
}

export function newInvoice(p: { account: string; by: string; file: Invoice["file"] }, now = new Date()): Invoice {
  return { id: randomUUID(), account: p.account, at: now.toISOString(), by: p.by, file: p.file, status: "failed", supplier: "", supplierAddress: "", buyer: "", buyerAddress: "", date: "", orderNo: "", total: 0, currency: "", items: [] };
}
