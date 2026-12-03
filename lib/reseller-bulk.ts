/**
 * Rocco Reseller at scale (Dec 3, 2026, Praveen's review item 18; docs/RESELLER.md). Pure, tested in
 * lib/reseller-bulk.test.ts. Live calls stay in lib/reseller-amazon.ts and the routes.
 *  (a) Bulk approve: "Match all N within your min/max": which Buy Box SKUs go, which are skipped and why.
 *  (b) Min/max by rule: min = buy cost + Amazon fees + X% ROI (max = min × Y or current price × Y).
 *  (c) CSV import of buy cost and/or min/max (Rocco's template + common sourcing/repricer export headers).
 */
import Papa from "papaparse";
import type { FeeQuote, Match } from "./reseller";

const r2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- (a) bulk approve ----------
export interface BulkCandidate {
  sku: string; state: string; price?: number; min?: number; max?: number;
  match: Match; readOnly?: boolean; readOnlyWhy?: string;
}
export interface BulkPlan { go: { sku: string; from: number; to: number }[]; skipped: { sku: string; why: string }[] }

/**
 * Which lost/shared SKUs a bulk match changes. Skips (with the reason shown to the seller): repricer read-only SKUs,
 * no min, a match that isn't possible inside min/max, the same SKU + price already sent in the last 10 minutes, and
 * anything past the team's daily write limit (`room` = writes left today).
 */
export function bulkPlan(items: BulkCandidate[], o: { room: number; recent?: { sku: string; price: number }[]; only?: string[] }): BulkPlan {
  const go: BulkPlan["go"] = [], skipped: BulkPlan["skipped"] = [];
  const only = o.only?.length ? new Set(o.only) : null;
  const seen = new Set<string>();
  for (const i of items) {
    if (i.state !== "lost" && i.state !== "shared") continue;
    if (only && !only.has(i.sku)) continue;
    if (seen.has(i.sku)) continue;
    seen.add(i.sku);
    if (i.readOnly) { skipped.push({ sku: i.sku, why: `Read-only: ${i.readOnlyWhy ?? "a repricer sets this price"}` }); continue; }
    if (i.min == null || !(i.min > 0)) { skipped.push({ sku: i.sku, why: "No minimum price set" }); continue; }
    if (!i.match.ok || !i.match.price || !i.price) { skipped.push({ sku: i.sku, why: i.match.why }); continue; }
    if (o.recent?.some((r) => r.sku === i.sku && Math.abs(r.price - i.match.price!) < 0.005)) { skipped.push({ sku: i.sku, why: "Already sent in the last 10 minutes" }); continue; }
    if (go.length >= Math.max(0, o.room)) { skipped.push({ sku: i.sku, why: "Daily safety limit on changes reached: the rest can go tomorrow" }); continue; }
    go.push({ sku: i.sku, from: i.price, to: i.match.price });
  }
  return { go, skipped };
}

// ---------------------------------------------------------------- (b) min/max by rule ----------
export type MaxMode = "none" | "min" | "price";
export interface MinMaxRule { roiPct: number; maxMode: MaxMode; y?: number }

/** Plain-English problem with a rule, or null. */
export function checkMinMaxRule(r: Partial<MinMaxRule>): string | null {
  const x = Number(r.roiPct);
  if (!Number.isFinite(x) || x < 0 || x > 500) return "ROI must be between 0% and 500%.";
  if (r.maxMode && !["none", "min", "price"].includes(r.maxMode)) return "Pick how to set the maximum.";
  if (r.maxMode && r.maxMode !== "none") { const y = Number(r.y); if (!Number.isFinite(y) || y < 1 || y > 10) return "The maximum multiplier must be between 1 and 10."; }
  return null;
}

/**
 * min = the price where (price − Amazon fees(price) − cost) ÷ cost = X%. Amazon's referral fee is a % of the price and
 * the FBA fee is fixed per unit, so from one fee quote: rate = referral ÷ quoted price, fixed = total − referral,
 * min = (cost × (1 + X) + fixed) ÷ (1 − rate), rounded up to the cent. X = 0 is break-even.
 * max = min × Y, or the current price × Y (never below min), or none.
 */
export function ruleMinMax(cost: number, q: FeeQuote | undefined, rule: MinMaxRule, current?: number): { min: number; max?: number } | { error: string } {
  if (!(cost > 0)) return { error: "No buy cost" };
  if (!q || !(q.price > 0)) return { error: "Amazon didn't return a fee estimate" };
  const rate = q.referral / q.price, fixed = q.total - q.referral;
  if (rate >= 0.9 || fixed < 0) return { error: "Amazon's fee estimate looks wrong" };
  const min = Math.ceil(((cost * (1 + rule.roiPct / 100) + fixed) / (1 - rate)) * 100) / 100;
  if (!(min > 0) || min > 100_000) return { error: "That minimum looks wrong" };
  const y = Number(rule.y);
  if (rule.maxMode === "min") return { min, max: r2(Math.max(min, min * y)) };
  if (rule.maxMode === "price") return current && current > 0 ? { min, max: r2(Math.max(min, current * y)) } : { min };
  return { min };
}

export interface RuleRow { sku: string; name: string; cost?: number; price?: number; oldMin?: number; oldMax?: number; min?: number; max?: number; skip?: string }

/** The preview table: one row per SKU, with the new min/max or why it's skipped (no cost, no fee quote). */
export function rulePreview(rows: { sku: string; name: string; cost?: number; price?: number; min?: number; max?: number }[], fees: Map<string, FeeQuote>, rule: MinMaxRule): RuleRow[] {
  return rows.map((r) => {
    const base = { sku: r.sku, name: r.name, cost: r.cost, price: r.price, oldMin: r.min, oldMax: r.max };
    if (!r.cost) return { ...base, skip: "No buy cost: add it in the table or import a CSV" };
    const m = ruleMinMax(r.cost, fees.get(r.sku), rule, r.price);
    if ("error" in m) return { ...base, skip: m.error };
    return { ...base, min: m.min, ...(m.max !== undefined ? { max: m.max } : {}) };
  });
}

// ---------------------------------------------------------------- (c) CSV import ----------
/** Accepted headers (case and spacing ignored), Rocco's template first. */
export const IMPORT_HEADERS = {
  sku: ["sku", "seller sku", "seller-sku", "msku", "merchant sku"],
  asin: ["asin", "asin1"],
  cost: ["cost", "buy cost", "unit cost", "cogs", "cost per unit", "buy price"],
  min: ["min", "min price", "minimum price", "minimum"],
  max: ["max", "max price", "maximum price", "maximum"],
} as const;
export type ImportField = keyof typeof IMPORT_HEADERS;
export const IMPORT_TEMPLATE = "sku,asin,cost,min,max\nMY-SKU-1,B0XXXXXXXX,8.50,14.99,24.99\n";

const norm = (h: string) => h.toLowerCase().replace(/[_\s]+/g, " ").replace(/[^a-z0-9 -]/g, "").trim();

/** Header row → which column holds which field. */
export function mapHeaders(headers: string[]): Partial<Record<ImportField, string>> {
  const out: Partial<Record<ImportField, string>> = {};
  for (const f of Object.keys(IMPORT_HEADERS) as ImportField[]) {
    const want = IMPORT_HEADERS[f] as readonly string[];
    const h = headers.find((x) => want.includes(norm(x)));
    if (h !== undefined) out[f] = h;
  }
  return out;
}

export interface ImportRow { line: number; sku?: string; asin?: string; cost?: number; min?: number; max?: number }

/** A CSV (or tab/semicolon separated) file → rows with the fields it has. Errors are per line, in plain English. */
export function parseImport(text: string): { rows: ImportRow[]; fields: ImportField[]; errors: string[] } {
  const p = Papa.parse<Record<string, string>>(String(text ?? "").replace(/^﻿/, "").trim(), { header: true, skipEmptyLines: true, delimitersToGuess: [",", "\t", ";", "|"] });
  const map = mapHeaders(p.meta.fields ?? []);
  const fields = Object.keys(map) as ImportField[];
  const errors: string[] = [];
  if (!map.sku && !map.asin) return { rows: [], fields, errors: ["No SKU or ASIN column. Use the template: sku, asin, cost, min, max."] };
  if (!map.cost && !map.min && !map.max) return { rows: [], fields, errors: ["No cost, min or max column. Use the template: sku, asin, cost, min, max."] };
  const money = (v: unknown) => { const s = String(v ?? "").replace(/[$£€,\s]/g, ""); if (!s) return undefined; const n = Number(s); return Number.isFinite(n) && n > 0 && n <= 100_000 ? r2(n) : NaN; };
  const rows: ImportRow[] = [];
  p.data.slice(0, 5000).forEach((r, i) => {
    const sku = map.sku ? String(r[map.sku] ?? "").trim().slice(0, 200) || undefined : undefined;
    const asin = map.asin ? String(r[map.asin] ?? "").trim().toUpperCase() || undefined : undefined;
    if (!sku && !asin) return;
    const cost = map.cost ? money(r[map.cost]) : undefined, min = map.min ? money(r[map.min]) : undefined, max = map.max ? money(r[map.max]) : undefined;
    const bad = ([["cost", cost], ["min", min], ["max", max]] as const).find(([, v]) => Number.isNaN(v));
    if (bad) { errors.push(`Line ${i + 2}: ${sku ?? asin} has a ${bad[0]} that isn't a price.`); return; }
    if (min !== undefined && max !== undefined && min > max) { errors.push(`Line ${i + 2}: ${sku ?? asin} has min above max.`); return; }
    if (cost === undefined && min === undefined && max === undefined) return;
    rows.push({ line: i + 2, sku, asin, cost, min, max });
  });
  return { rows, fields, errors: errors.slice(0, 20) };
}

export interface ImportMatch { sku: string; name: string; by: "sku" | "asin"; cost?: number; min?: number; max?: number }

/**
 * Match imported rows to this account's SKUs: by SKU first, else by ASIN (an ASIN sold under several SKUs updates
 * all of them). Rows that match nothing are listed as unmatched. Later rows win for the same SKU.
 */
export function matchImport(rows: ImportRow[], skus: { sku: string; asin: string; name: string }[]): { matched: ImportMatch[]; unmatched: ImportRow[] } {
  const bySku = new Map(skus.map((s) => [s.sku.toLowerCase(), s]));
  const byAsin = new Map<string, typeof skus>();
  for (const s of skus) if (s.asin) byAsin.set(s.asin.toUpperCase(), [...(byAsin.get(s.asin.toUpperCase()) ?? []), s]);
  const out = new Map<string, ImportMatch>(), unmatched: ImportRow[] = [];
  for (const r of rows) {
    const hit = r.sku ? bySku.get(r.sku.toLowerCase()) : undefined;
    const targets = hit ? [hit] : r.asin ? byAsin.get(r.asin) ?? [] : [];
    if (!targets.length) { unmatched.push(r); continue; }
    for (const t of targets) {
      const prev = out.get(t.sku);
      out.set(t.sku, { sku: t.sku, name: t.name, by: hit ? "sku" : "asin", ...(prev ?? {}), ...(r.cost !== undefined ? { cost: r.cost } : {}), ...(r.min !== undefined ? { min: r.min } : {}), ...(r.max !== undefined ? { max: r.max } : {}) });
    }
  }
  return { matched: [...out.values()], unmatched };
}
