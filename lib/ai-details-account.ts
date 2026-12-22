import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import Papa from "papaparse";
import { z } from "zod";
import { asPerson } from "./amazon/approve";
import { listingText } from "./ai-ready";
import { catalogText, checkValue, cleanSuggestion, detailFields, detailRows, detailScore, fillBody, missingRows, undoBody, type DetailField, type DetailsCheck } from "./ai-details";
import { brainOn } from "./brain";
import { runAction, waitForAction } from "./datadoe";
import { exportCsv, findSource, splitBySeller, type Pull } from "./datadoe-sync";
import { fetchListings, newEdit, verifiedWrite, type ListingEdit } from "./listings";
import { AI_DETAILS_SYSTEM, AI_DETAILS_VERSION } from "./prompts/ai-details";
import { LIMIT_MSG, spend } from "./security";
import type { ConnectedAccount, Store, Workspace } from "./store/types";

/**
 * Product details AI reads, for one product in a connected account (AI shopping page, lib/ai-details.ts):
 *  1. Amazon's field list for the product type (AMAZON_LISTINGS_PRODUCT_TYPE_DEFINITION_FIND, read; kept 30 days per type).
 *  2. The catalog record shoppers and AI see (DataDoe "Product Catalog by ASIN (Raw JSON)", one export). This table is
 *     off by default in DataDoe; without it Rocco would only see what this account sent, which can look empty when the
 *     page isn't (another contributor's catalog content), so the check stops and says how to switch it on.
 *  3. One Claude call suggests values for empty fields from the listing's own words; the code keeps only quoted ones.
 * Writes: fill empty fields only (one DETAILS_UPDATE, Amazon's check first), each field logged as its own edit; Undo
 * deletes exactly what Rocco sent.
 */
export const CATALOG_PULL: Pull = { kind: "listing_health", table: "amazon_products_raw", query: "Product Catalog by ASIN (Raw JSON)", days: 1, shape: "daily", optional: true, cols: { child_asin: "asin", product_type: "type", attributes: "attrs" } };
export const CATALOG_OFF = "Rocco needs Amazon's full catalog record for this check. In DataDoe: Settings → Data → switch on “Product Catalog by ASIN (Raw JSON)”, then run the check again (the first load can take up to a day).";
const PTD_DAYS = 30;

type Obj = Record<string, unknown>;
const parse = (s: unknown): unknown => { if (typeof s !== "string") return s; try { return JSON.parse(s); } catch { return null; } };

async function fieldsFor(store: Store, ws: Workspace, account: ConnectedAccount, productType: string, now: Date): Promise<DetailField[] | null> {
  const key = `${account.country}:${productType}`;
  const hit = ws.amazon?.ptdFields?.[key];
  if (hit && now.getTime() - Date.parse(hit.at) < PTD_DAYS * 86_400_000) return hit.fields;
  const r = await runAction(account.id, "AMAZON_LISTINGS_PRODUCT_TYPE_DEFINITION_FIND", { definitions: [{ identifierType: "PRODUCT_TYPE", identifier: productType, productTypeRequirementsSet: "LISTING" }] }, { idempotencyKey: `rocco:${account.id}:ptd:${productType}:${now.toISOString().slice(0, 10)}` });
  if (!r.ok || !r.id) return null;
  const done = await waitForAction(r.id, 20);
  const def = ((done?.result as Obj | undefined)?.success as Obj[] | undefined)?.[0];
  const props = (def?.rawSchema as Obj | undefined)?.properties;
  if (!props) return null;
  const fields = detailFields(props);
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  if (fresh.amazon) { fresh.amazon.ptdFields = { ...(fresh.amazon.ptdFields ?? {}), [key]: { at: now.toISOString(), fields } }; await store.saveWorkspace(fresh); ws.amazon = fresh.amazon; }
  return fields;
}

async function catalogFor(account: ConnectedAccount, asin: string, now: Date): Promise<{ attrs: Obj; productType?: string } | "off" | null> {
  const src = await findSource(account.id, CATALOG_PULL).catch(() => null);
  if (!src || src.enabled === false) return "off";
  const csv = await exportCsv([account.id], src, CATALOG_PULL, now);
  const rows = splitBySeller(Papa.parse<Obj>(csv, { header: true, skipEmptyLines: true }).data, [account.id]).get(account.id) ?? [];
  const row = rows.find((r) => String(r.child_asin ?? "").toUpperCase() === asin.toUpperCase());
  if (!row) return null;
  return { attrs: (parse(row.attributes) as Obj) ?? {}, productType: String(row.product_type ?? "") || undefined };
}

let client: Anthropic | null = null;
const Sug = z.object({ fields: z.array(z.object({ name: z.string(), values: z.array(z.string()), quote: z.string() })) });

async function suggest(text: string, rows: DetailsCheck["rows"]) {
  const open = missingRows(rows);
  if (!brainOn() || !open.length || text.length < 20) return;
  const list = open.map((f) => `- ${f.name} (${f.title}${f.kind === "number" ? ", number" : ""}${f.multi ? ", several values" : ", one value"}): ${f.hint}${f.options?.length && f.options.length <= 60 ? ` Accepted: ${f.options.join(" | ")}` : ""}`).join("\n");
  try {
    const res = await (client ??= new Anthropic()).beta.messages.parse({
      model: "claude-opus-5-5", max_tokens: 3000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(Sug) },
      system: [{ type: "text", text: AI_DETAILS_SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `Listing:\n${text.slice(0, 6000)}\n\nEmpty fields:\n${list}` }],
    });
    console.info(`[ai] ${AI_DETAILS_VERSION} in=${res.usage?.input_tokens ?? 0} out=${res.usage?.output_tokens ?? 0}`);
    for (const s of res.parsed_output?.fields ?? []) {
      const row = open.find((r) => r.name === s.name);
      const ok = row ? cleanSuggestion(row, s, text) : null;
      if (row && ok) { row.suggest = ok.suggest; row.quote = ok.quote; }
    }
  } catch (e) { console.warn(`[${AI_DETAILS_VERSION}] failed`, e instanceof Error ? e.message : e); }
}

/** Run the details check for one product. Changes nothing in Amazon. The caller spends the `aiChecks` limit. */
export async function detailsCheck(store: Store, ws: Workspace, account: ConnectedAccount, sku: string, now = new Date()): Promise<{ ok: true; result: DetailsCheck } | { ok: false; error: string; off?: boolean }> {
  const { listings } = await fetchListings(account.id, [sku]).catch(() => ({ listings: [] }));
  const l = listings[0];
  if (!l?.asin) return { ok: false, error: "Couldn't read that listing from Amazon right now. Try again in a minute." };
  const cat = await catalogFor(account, l.asin, now).catch(() => null);
  if (cat === "off") return { ok: false, error: CATALOG_OFF, off: true };
  if (!cat) return { ok: false, error: "Amazon's catalog record for this product hasn't loaded into DataDoe yet. Try again tomorrow." };
  const productType = cat.productType || l.productType;
  if (!productType) return { ok: false, error: "Amazon didn't say which product type this is, so Rocco can't list its fields." };
  const fields = await fieldsFor(store, ws, account, productType, now).catch(() => null);
  if (!fields) return { ok: false, error: "Couldn't read Amazon's field list for this product type right now. Try again in a minute." };
  const rows = detailRows(fields, cat.attrs);
  const c = catalogText(cat.attrs);
  const text = listingText({ title: c.title || l.title, bullets: c.bullets.length ? c.bullets : l.bullets, description: c.description || l.description });
  await suggest(text, rows);
  const result: DetailsCheck = { at: now.toISOString(), asin: l.asin, sku, productType, title: (c.title || l.title).slice(0, 300), rows, ...detailScore(rows) };
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  if (fresh.amazon) {
    const per = fresh.amazon.aiDetails ?? {};
    fresh.amazon.aiDetails = { ...per, [account.id]: { ...(per[account.id] ?? {}), [l.asin]: result } };
    await store.saveWorkspace(fresh);
    ws.amazon = fresh.amazon;
  }
  return { ok: true, result };
}

/**
 * Fill empty fields after the seller's yes. Every value is checked; a field Amazon already has a value for is refused
 * (Rocco never overwrites catalog details). One Amazon write for all of them; one log entry per field, each with Undo.
 */
export async function fillDetails(store: Store, ws: Workspace, account: ConnectedAccount, asin: string, values: Record<string, string[]>, by: string): Promise<{ ok: boolean; error?: string; edits?: ListingEdit[]; warnings?: string[]; status?: number }> {
  const check = ws.amazon?.aiDetails?.[account.id]?.[asin];
  if (!check) return { ok: false, error: "Run the check first.", status: 400 };
  const fills: { field: DetailField; values: string[] }[] = [];
  for (const [name, vs] of Object.entries(values)) {
    const row = check.rows.find((r) => r.name === name);
    if (!row) return { ok: false, error: "That field isn't on this product.", status: 400 };
    if (row.current.length) return { ok: false, error: `${row.title} already has a value on Amazon; Rocco doesn't overwrite it.`, status: 400 };
    const clean = (vs ?? []).map((v) => String(v).trim()).filter(Boolean);
    const problem = checkValue(row, clean);
    if (problem) return { ok: false, error: problem, status: 400 };
    fills.push({ field: row, values: clean });
  }
  if (!fills.length) return { ok: false, error: "Tick at least one detail.", status: 400 };
  if (!(await spend(store, ws, "writes", fills.length))) return { ok: false, error: LIMIT_MSG.writes, status: 429 };
  const body = fillBody(check.sku, check.productType, account.country, fills);
  const res = await asPerson(store, ws, () => verifiedWrite(account.id, body, `rocco:${ws.id}:details:${check.sku}:${Date.now().toString(36)}`));
  if (!res.ok) return { ok: false, error: res.error };
  const edits = fills.map((f, i) => newEdit({
    account: account.id, sku: check.sku, asin, by, field: "attribute", attribute: f.field.name, productType: check.productType,
    before: "", after: f.values, status: res.pending ? "pending" : "applied", actionId: res.actionId,
    sent: body.details.changes[i].change.value,
  }));
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  if (fresh.amazon) {
    fresh.amazon.listingEdits = [...(fresh.amazon.listingEdits ?? []), ...edits].slice(-300);
    const c = fresh.amazon.aiDetails?.[account.id]?.[asin];
    if (c) { for (const f of fills) { const r = c.rows.find((x) => x.name === f.field.name); if (r) r.current = f.values; } Object.assign(c, detailScore(c.rows)); }
    await store.saveWorkspace(fresh);
    ws.amazon = fresh.amazon;
  }
  return { ok: true, edits, warnings: res.warnings };
}

/** Undo one filled field: delete exactly the values Rocco sent. */
export async function undoDetail(store: Store, ws: Workspace, account: ConnectedAccount, e: ListingEdit): Promise<{ ok: boolean; error?: string }> {
  if (!e.attribute || !e.productType || !e.sent?.length) return { ok: false, error: "Rocco didn't keep what it sent for this one, so it can't undo it here. Change it back in Seller Central." };
  const res = await asPerson(store, ws, () => verifiedWrite(account.id, undoBody(e.sku, e.productType!, e.attribute!, e.sent!), `rocco:${ws.id}:undo:${e.id}`));
  if (!res.ok) return { ok: false, error: res.error };
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  const fe = fresh.amazon?.listingEdits?.find((x) => x.id === e.id);
  if (fe) fe.status = "undone";
  const c = e.asin ? fresh.amazon?.aiDetails?.[account.id]?.[e.asin] : undefined;
  if (c) { const r = c.rows.find((x) => x.name === e.attribute); if (r) r.current = []; Object.assign(c, detailScore(c.rows)); }
  await store.saveWorkspace(fresh);
  ws.amazon = fresh.amazon;
  return { ok: true };
}
