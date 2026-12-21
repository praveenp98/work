import { logId } from "./log-history";
import type { LogEntry } from "./log-types";

/**
 * Three more Amazon feeds for Rocco Logs (pure):
 *  - promotions: DataDoe amazon_promotion_versions stores a new version each time a coupon or promotion's discount,
 *    schedule, budget, fees or products change. Each new version is a change. A status-only change adds no version.
 *  - branded content: DataDoe amazon_notifications_branded_item_content_change, Amazon's near real-time notice that
 *    a Brand Registry ASIN's title, bullets, description or images changed (names of what changed, not the text).
 *  - A+: which A+ document is live on each ASIN (read weekly with the A+ publish records Action); a new document = A+ changed.
 */
type Row = Record<string, unknown>;
type Ctx = { workspaceId: string; accountId: string };
const s = (v: unknown) => (v == null ? "" : String(v)).trim();
const iso = (v: unknown) => { const t = Date.parse(s(v)); return Number.isFinite(t) ? new Date(t).toISOString() : ""; };
const num = (v: unknown) => { const x = s(v); if (!x) return undefined; const n = Number(x); return Number.isFinite(n) ? n : undefined; };
const dateOnly = (v: unknown) => s(v).slice(0, 10);
const truthy = (v: unknown) => /^(true|1|t|yes)$/i.test(s(v));

// ---------- promotions ----------
/** One version's settings as short "key value" words (what a person compares). */
function promoTerms(r: Row): Record<string, string> {
  const pct = num(r.benefit_percent_off), amt = num(r.benefit_amount_off), budget = num(r.budget_value);
  const cur = s(r.benefit_currency) || s(r.budget_currency);
  const t: Record<string, string> = {};
  if (pct != null) t.discount = `${pct}% off`;
  else if (amt != null) t.discount = `${cur ? `${cur} ` : ""}${amt} off`;
  const from = dateOnly(r.start_date), to = dateOnly(r.end_date);
  if (from || to) t.dates = `${from || "?"} to ${to || "?"}`;
  if (budget != null) t.budget = `budget ${s(r.budget_currency) ? `${s(r.budget_currency)} ` : ""}${budget}`;
  if (s(r.selection_revision_id)) t.products = `product list v${s(r.selection_revision_id)}`;
  if (s(r.status)) t.status = s(r.status).toLowerCase();
  return t;
}
const termsText = (t: Record<string, string>, keys = Object.keys(t)) => keys.map((k) => t[k]).filter(Boolean).join(", ");

export function promoEntries(rows: Row[], ctx: Ctx): LogEntry[] {
  const by = new Map<string, Row[]>();
  for (const r of rows) { const id = s(r.promotion_id); if (!id) continue; if (!by.has(id)) by.set(id, []); by.get(id)!.push(r); }
  const out: LogEntry[] = [];
  for (const [id, list] of by) {
    const seen = new Set<string>();
    const vs = list.filter((r) => { const v = s(r.version_number) || s(r.first_seen_at); if (seen.has(v)) return false; seen.add(v); return true; })
      .sort((a, b) => (num(a.version_number) ?? 0) - (num(b.version_number) ?? 0) || s(a.first_seen_at).localeCompare(s(b.first_seen_at)));
    for (const r of vs) {
      const n = num(r.version_number) ?? 0;
      // The first version copied in when DataDoe switched the table on is the starting point, not a change.
      if (n <= 1 && /seed/i.test(s(r.version_source))) continue;
      const prev = vs.find((x) => (num(x.version_number) ?? 0) === n - 1);
      const at = (!truthy(r.valid_from_is_observed_time) && iso(r.valid_from)) || iso(r.first_seen_at) || iso(r.valid_from);
      if (!at) continue;
      const kind = s(r.coupon_type) ? "coupon" : (s(r.promotion_type) || "promotion").toLowerCase().replace(/_/g, " ");
      const now = promoTerms(r), before = prev ? promoTerms(prev) : undefined;
      const changed = before ? Object.keys({ ...now, ...before }).filter((k) => k !== "status" && now[k] !== before[k]) : [];
      const created = n <= 1;
      out.push({
        id: logId("p", ctx.accountId, id, String(n), s(r.first_seen_at)), workspaceId: ctx.workspaceId, accountId: ctx.accountId, at, area: "promo",
        entity: `${kind} “${s(r.promotion_title) || id}”${created ? " created" : ""}`, entityId: id,
        from: before ? termsText(before, changed.length ? changed : undefined) || undefined : undefined,
        to: termsText(now, before && changed.length ? changed : undefined) || undefined,
        source: "snapshot_diff",
        raw: { feed: "promotions", field: "promo", version: n, status: s(r.status) || undefined, ...(before ? {} : created ? {} : { earlierVersionNotLoaded: true }) },
      });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// ---------- branded content notices ----------
type BrandField = "title" | "bullets" | "description" | "images";
export function brandFields(attrs: unknown): BrandField[] {
  let list: string[] = [];
  const raw = s(attrs);
  if (!raw) return [];
  try { const v = JSON.parse(raw) as unknown; list = Array.isArray(v) ? v.map(String) : [String(v)]; } catch { list = raw.replace(/^[{[]|[}\]]$/g, "").split(/[,;|\s]+/); }
  const out = new Set<BrandField>();
  for (const a of list.map((x) => x.replace(/["']/g, "").trim().toLowerCase()).filter(Boolean)) {
    if (a === "item_name") out.add("title");
    else if (a.startsWith("bullet_point")) out.add("bullets");
    else if (a.startsWith("product_description")) out.add("description");
    else if (/image_locator/.test(a)) out.add("images");
  }
  return [...out];
}
const BRAND_WORD: Record<BrandField, string> = { title: "title", bullets: "bullets", description: "description", images: "images" };

export function brandedEntries(rows: Row[], ctx: Ctx): LogEntry[] {
  const out: LogEntry[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const asin = s(r.asin), at = iso(r.event_time);
    if (!asin || !at) continue;
    const fields = brandFields(r.attributes_changed);
    for (const f of fields) {
      const id = logId("b", ctx.accountId, asin, f, at);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id, workspaceId: ctx.workspaceId, accountId: ctx.accountId, at, area: f === "images" ? "images" : "listing",
        entity: `${asin} ${BRAND_WORD[f]}`, entityId: asin, source: "amazon_history",
        raw: { feed: "branded_content", field: f, asin, notice: s(r.sp_api_notification_id) || undefined },
      });
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// ---------- A+ ----------
export interface AplusState { at: string; keys: Record<string, string> }

/**
 * ASIN → live A+ document key, out of the publish records Action's result. null when the shape isn't recognised
 * (then nothing is compared, so a read problem never looks like "A+ removed").
 */
export function aplusKeys(result: unknown): Record<string, string> | null {
  if (result == null) return null;
  let v = result;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return null; } }
  const out: Record<string, string> = {};
  let recognised = false;
  const walk = (x: unknown, asin?: string) => {
    if (Array.isArray(x)) { x.forEach((y) => walk(y, asin)); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Row;
    const a = s(o.asin) || (Array.isArray(o.asinSet) && o.asinSet.length === 1 ? s(o.asinSet[0]) : "") || asin;
    if ("records" in o || "publishRecordList" in o || "publishRecords" in o || "items" in o || "results" in o) recognised = true;
    const key = s(o.contentReferenceKey);
    if (key && a && /^[A-Z0-9]{10}$/.test(a)) { recognised = true; if (!out[a]) out[a] = key; return; }
    for (const val of Object.values(o)) walk(val, a);
  };
  walk(v);
  return recognised ? out : null;
}

/** A+ changes since last week's read, for the ASINs that were read. No earlier read = baseline. */
export function diffAplus(prev: AplusState | undefined, next: AplusState, asins: string[], ctx: Ctx): LogEntry[] {
  if (!prev) return [];
  const out: LogEntry[] = [];
  for (const asin of asins) {
    if (!(asin in prev.keys) && !(asin in next.keys)) continue;
    const a = prev.keys[asin], b = next.keys[asin];
    if (a === b) continue;
    out.push({
      id: logId("a", ctx.accountId, asin, a, b), workspaceId: ctx.workspaceId, accountId: ctx.accountId, at: next.at, area: "aplus",
      entity: `${asin} A+ ${!a ? "added" : !b ? "removed" : "changed"}`, entityId: asin,
      from: a ? `A+ document ${a}` : "no A+", to: b ? `A+ document ${b}` : "no A+", source: "snapshot_diff",
      raw: { feed: "aplus", field: "aplus", asin, seenFrom: prev.at },
    });
  }
  return out;
}
