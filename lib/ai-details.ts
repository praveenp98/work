import { MARKETPLACE } from "./restock";
import { languageTag } from "./listings";
import { AI_READY_DAYS, norm } from "./ai-ready";

/**
 * Product details AI reads (part of the AI shopping check). AI shopping assistants answer from a product's catalog
 * details (material, special features, what it's for, how many, size…), not only the title and bullets. This finds
 * which of those details are empty on Amazon for one product, suggests a value only when the listing's own words say
 * it, and builds the Amazon write (fill empty fields only; never overwrite one Amazon has) and its Undo (DELETE).
 *
 * Inputs are official only: the product type definition (Amazon's field list for that product type, Listings API) and
 * the catalog record (Catalog Items attributes, DataDoe "Product Catalog by ASIN (Raw JSON)"). Pure, tested in
 * lib/ai-details.test.ts against a real PLANNER definition (fixtures/ptd/planner-us.json).
 */

/** Fields shoppers ask AI about, most useful first. Only those the product type has, and that Rocco can write simply. */
export const AI_FIELDS = [
  "special_feature", "recommended_uses_for_product", "target_audience_keyword", "target_audience", "included_components",
  "material", "number_of_items", "number_of_pieces", "unit_count", "size", "color", "style", "pattern", "theme",
  "occasion_type", "age_range_description", "item_form", "scent", "flavor", "skin_type", "hair_type", "sport_type",
  "fit_type", "specific_uses_for_product", "product_benefit", "compatible_devices", "power_source", "care_instructions",
  "pages", "binding", "format", "paper_size", "ruling_type", "calendar_type", "model_name",
] as const;
/** At most this many fields per product, so the list stays something a person finishes. */
export const MAX_FIELDS = 12;

export interface DetailField {
  name: string; title: string; hint: string;
  kind: "text" | "number";
  /** Allowed values when Amazon only accepts a list; `strict` = nothing else is accepted. */
  options?: string[]; strict?: boolean;
  /** Amazon's display names for the options (same order), e.g. "Ring Bound" for ring_bound. */
  labels?: string[];
  /** Amazon accepts several values (e.g. special features). */
  multi: boolean;
  /** The value carries a language tag (most text fields). */
  lang: boolean;
  maxBytes?: number;
}

type Obj = Record<string, unknown>;
const o = (x: unknown): Obj => (x && typeof x === "object" && !Array.isArray(x) ? (x as Obj) : {});
const strs = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : []);

/** Amazon's product type definition (rawSchema.properties) → the AI fields Rocco can fill, in AI_FIELDS order. */
export function detailFields(properties: unknown): DetailField[] {
  const props = o(properties);
  const out: DetailField[] = [];
  for (const name of AI_FIELDS) {
    const p = o(props[name]);
    const items = o(p.items);
    const v = o(o(items.properties).value);
    const t = String(v.type ?? "");
    if (!["string", "integer", "number"].includes(t)) continue;
    // Only plain fields: value (+ language / marketplace). Nested ones (weight with unit, language with type…) are skipped.
    const req = strs(items.required);
    if (!req.includes("value") || req.some((r) => !["value", "language_tag", "marketplace_id"].includes(r))) continue;
    if (v.editable === false || v.hidden === true) continue;
    const direct = strs(v.enum);
    const any = Array.isArray(v.anyOf) ? (v.anyOf as unknown[]).map(o) : [];
    const fromAny = any.flatMap((a) => strs(a.enum));
    const names = direct.length ? strs(v.enumNames) : any.flatMap((a) => strs(a.enumNames));
    const free = !direct.length && (!any.length || any.some((a) => !Array.isArray(a.enum)));
    const options = (direct.length ? direct : fromAny).slice(0, 200);
    out.push({
      name, title: String(p.title ?? name).slice(0, 60), hint: String(p.description ?? "").replace(/\s+/g, " ").slice(0, 200),
      kind: t === "string" ? "text" : "number",
      ...(options.length ? { options, strict: !free, ...(names.length === options.length || names.length >= options.length ? { labels: names.slice(0, options.length) } : {}) } : {}),
      multi: Number(p.maxUniqueItems ?? 1) > 1,
      lang: "language_tag" in o(items.properties),
      ...(Number(v.maxUtf8ByteLength) > 0 ? { maxBytes: Number(v.maxUtf8ByteLength) } : {}),
    });
    if (out.length >= MAX_FIELDS) break;
  }
  return out;
}

/** Does this attribute have any value? (Amazon attributes are arrays of { value, marketplace_id, … }.) */
export function hasValue(attrs: unknown, name: string): boolean {
  const a = o(attrs)[name];
  if (!Array.isArray(a)) return false;
  return a.some((x) => { const v = o(x).value; return v !== undefined && v !== null && String(v).trim() !== ""; });
}

/** Values Amazon already has for a field (shown next to filled fields). */
export const valuesOf = (attrs: unknown, name: string): string[] => {
  const a = o(attrs)[name];
  return Array.isArray(a) ? a.map((x) => o(x).value).filter((v) => v !== undefined && v !== null && String(v).trim() !== "").map(String).slice(0, 8) : [];
};

export interface DetailRow extends DetailField {
  /** What Amazon shows today (empty = missing). */
  current: string[];
  /** Rocco's suggestion, only when the listing says it (the quote proves it). */
  suggest?: string[]; quote?: string;
}
export interface DetailsCheck {
  at: string; asin: string; sku: string; productType: string; title: string;
  rows: DetailRow[];
  /** Of the AI fields this product type has: how many have a value on Amazon. */
  filled: number; total: number;
}

/** Combine the field list with the catalog (and this account's own listing) values. */
export function detailRows(fields: DetailField[], catalog: unknown, listing?: unknown): DetailRow[] {
  return fields.map((f) => ({ ...f, current: valuesOf(catalog, f.name).length ? valuesOf(catalog, f.name) : valuesOf(listing, f.name) }));
}
export const missingRows = (rows: DetailRow[]) => rows.filter((r) => !r.current.length);

/**
 * Keep a suggestion only when it is true to the listing: the quote is literally in the listing text, a number appears
 * in the quote, and a value from a list is one Amazon accepts (matched to Amazon's spelling).
 */
export function cleanSuggestion(f: DetailField, raw: { values?: string[]; quote?: string }, text: string): { suggest: string[]; quote: string } | null {
  const quote = String(raw.quote ?? "").trim();
  if (quote.length < 3 || !norm(text).includes(norm(quote))) return null;
  let vals = (raw.values ?? []).map((v) => String(v).replace(/\s+/g, " ").trim()).filter(Boolean);
  if (f.kind === "number") {
    vals = vals.filter((v) => /^\d+(\.\d+)?$/.test(v) && new RegExp(`\\b${v.replace(".", "\\.")}\\b`).test(quote));
  } else if (f.options?.length && f.strict) {
    vals = vals.map((v) => optionCode(f, v) ?? "").filter(Boolean);
  } else if (f.options?.length) {
    vals = vals.map((v) => optionCode(f, v) ?? v);
  }
  vals = [...new Set(vals)].slice(0, f.multi ? 5 : 1);
  if (f.maxBytes) vals = vals.filter((v) => new TextEncoder().encode(v).length <= f.maxBytes!);
  return vals.length ? { suggest: vals, quote: quote.slice(0, 300) } : null;
}

/** Amazon's code for a value given as the code or its display name ("Ring Bound" → ring_bound); undefined if neither. */
export function optionCode(f: Pick<DetailField, "options" | "labels">, v: string): string | undefined {
  const low = v.trim().toLowerCase();
  const i = (f.options ?? []).findIndex((x, j) => x.toLowerCase() === low || f.labels?.[j]?.toLowerCase() === low);
  return i >= 0 ? f.options![i] : undefined;
}

/** A value the seller typed or approved: checked before anything goes to Amazon. Returns the problem, or null. */
export function checkValue(f: DetailField, values: string[]): string | null {
  const vs = values.map((v) => v.trim()).filter(Boolean);
  if (!vs.length) return `${f.title}: type a value or untick it.`;
  if (!f.multi && vs.length > 1) return `${f.title}: Amazon takes one value here.`;
  if (vs.length > 10) return `${f.title}: 10 values at most.`;
  for (const v of vs) {
    if (f.kind === "number" && !/^\d+(\.\d+)?$/.test(v)) return `${f.title}: a number, please.`;
    if (f.options?.length && f.strict && !optionCode(f, v)) return `${f.title}: pick one of Amazon's values.`;
    if (f.maxBytes && new TextEncoder().encode(v).length > f.maxBytes) return `${f.title}: too long.`;
    if (/\b(guarantee|cure|clinically|#1|best seller|fda)\b/i.test(v)) return `${f.title}: leave out claims Amazon removes.`;
  }
  return null;
}

/** One value as Amazon stores it. */
export function instance(f: Pick<DetailField, "kind" | "lang" | "options" | "strict" | "labels">, value: string, country: string): Obj {
  const marketplace_id = MARKETPLACE[country.toUpperCase()];
  const canon = optionCode(f, value);
  return {
    value: f.kind === "number" ? Number(value) : (canon ?? value),
    ...(f.lang ? { language_tag: languageTag(country) } : {}),
    ...(marketplace_id ? { marketplace_id } : {}),
  };
}

/** The Amazon write: fill these empty fields on one SKU (one Action, Amazon checks all of it together). */
export function fillBody(sku: string, productType: string, country: string, fills: { field: DetailField; values: string[] }[]) {
  return {
    type: "AMAZON_LISTINGS_DETAILS_UPDATE" as const,
    details: { changes: fills.map(({ field, values }) => ({ sku, productType, change: { parameterName: field.name, operation: "REPLACE", value: values.map((v) => instance(field, v, country)) } })) },
  };
}

/** Undo for a field Rocco filled: remove exactly the values Rocco sent (Amazon needs the instance to delete). */
export function undoBody(sku: string, productType: string, attribute: string, sent: Obj[]) {
  return { type: "AMAZON_LISTINGS_DETAILS_UPDATE" as const, details: { changes: [{ sku, productType, change: { parameterName: attribute, operation: "DELETE", value: sent } }] } };
}

/** Score line: "7 of 12 details filled". */
export const detailScore = (rows: DetailRow[]) => ({ filled: rows.filter((r) => r.current.length).length, total: rows.length });

/** Catalog text (title, bullets, description) from Catalog Items attributes, for suggestions and quotes. */
export function catalogText(attrs: unknown): { title: string; bullets: string[]; description: string } {
  return { title: valuesOf(attrs, "item_name")[0] ?? "", bullets: valuesOf(attrs, "bullet_point"), description: valuesOf(attrs, "product_description")[0] ?? "" };
}

/** A check is kept 30 days (same as the questions check). */
export const DETAILS_DAYS = AI_READY_DAYS;
