import { logId } from "./log-history";
import type { LogArea, LogEntry } from "./log-types";
import { parseAdjustments } from "./placement";

/**
 * Ads settings history (DataDoe amazon_ads_campaigns_history, amazon_ads_ad_groups_history, amazon_ads_targets_history):
 * Amazon's full settings for every campaign, ad group and target, observed about every 48 hours (large target lists
 * weekly). Comparing one observation of an entity with the next shows what changed between the two, whoever changed
 * it. This is the only Amazon source for Sponsored Display changes (Amazon's change history leaves SD out), and it
 * catches SP / SB settings the change history misses. The exact time isn't known: only "between <seen> and <seen>".
 * When Amazon's change history has the same change, that record wins (lib/rules/log-merge.ts dedupeObserved).
 */
type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? "" : String(v)).trim();
const iso = (v: unknown) => { const t = Date.parse(s(v)); return Number.isFinite(t) ? new Date(t).toISOString() : ""; };
const num = (v: unknown) => { const x = s(v); if (!x) return undefined; const n = Number(x.replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : undefined; };
const money = (n?: number) => (n == null ? undefined : String(Math.round(n * 100) / 100));

/** The daily budget out of the budget caps JSON (shape varies between ad types: read defensively). */
export function budgetOf(caps: unknown): number | undefined {
  let v: unknown = caps;
  if (typeof v === "string") { if (!v.trim()) return undefined; try { v = JSON.parse(v); } catch { return num(v); } }
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  let found: number | undefined;
  const walk = (x: unknown) => {
    if (found != null || x == null) return;
    if (typeof x === "number") return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (typeof x !== "object") return;
    for (const [k, val] of Object.entries(x as Row)) {
      if (found != null) return;
      if (/^(value|amount|budget|monetaryBudget|dailyBudget|budgetValue)$/i.test(k) && (typeof val === "number" || (typeof val === "string" && num(val) != null))) { found = num(val); return; }
      walk(val);
    }
  };
  walk(v);
  return found;
}

/** Placement adjustments in one comparable line: "top 50% · product 0% · rest 10%". */
export function placementsOf(json: unknown): string | undefined {
  if (json == null || s(json) === "") return undefined;
  const a = parseAdjustments(json);
  if (!a) return undefined;
  return `top ${a.top ?? 0}% · product ${a.product ?? 0}% · rest ${a.rest ?? 0}%`;
}

const AD_PRODUCT = (t: unknown) => { const x = s(t).toUpperCase(); return /DISPLAY/.test(x) ? "SPONSORED_DISPLAY" : /BRAND/.test(x) ? "SPONSORED_BRANDS" : /PRODUCT/.test(x) ? "SPONSORED_PRODUCTS" : x || undefined; };
const SHORT: Record<string, string> = { SPONSORED_DISPLAY: "SD", SPONSORED_BRANDS: "SB", SPONSORED_PRODUCTS: "SP" };

interface Obs {
  kind: "CAMPAIGN" | "AD_GROUP" | "KEYWORD" | "TARGET";
  id: string; at: string; adProduct?: string; campaignId?: string; entity: string;
  fields: Partial<Record<"state" | "budget" | "bid" | "name" | "placement" | "strategy", string>>;
}

function campaignObs(r: Row): Obs | null {
  const id = s(r.ad_campaign_id), at = iso(r.checked_at) || iso(r.source_requested_at);
  if (!id || !at) return null;
  return { kind: "CAMPAIGN", id, at, adProduct: AD_PRODUCT(r.ad_campaign_type), campaignId: id, entity: s(r.ad_campaign_name) || `campaign ${id}`,
    fields: { state: s(r.ad_campaign_state).toUpperCase() || undefined, budget: money(budgetOf(r.ad_campaign_budget_caps)), name: s(r.ad_campaign_name) || undefined, placement: placementsOf(r.ad_campaign_optimization_placement_bid_adjustments), strategy: s(r.ad_campaign_optimization_bid_strategy) || undefined } };
}
function adGroupObs(r: Row): Obs | null {
  const id = s(r.ad_group_id), at = iso(r.checked_at) || iso(r.source_requested_at);
  if (!id || !at) return null;
  return { kind: "AD_GROUP", id, at, adProduct: AD_PRODUCT(r.ad_group_type), campaignId: s(r.ad_campaign_id) || undefined, entity: `ad group “${s(r.ad_group_name) || id}”`,
    fields: { state: s(r.ad_group_state).toUpperCase() || undefined, bid: money(num(r.ad_group_default_bid)), name: s(r.ad_group_name) || undefined } };
}
function targetObs(r: Row): Obs | null {
  const id = s(r.ad_target_id), at = iso(r.checked_at) || iso(r.source_requested_at);
  if (!id || !at) return null;
  const neg = /^(true|1|t|yes)$/i.test(s(r.ad_target_negative));
  const kw = s(r.ad_target_keyword), asin = s(r.ad_target_asin), match = s(r.ad_target_match_type).toLowerCase();
  const isKw = !!kw || /KEYWORD/i.test(s(r.ad_target_type));
  const label = kw ? `${neg ? "negative " : ""}keyword “${kw}”${match ? ` (${match.replace(/_/g, " ")})` : ""}` : asin ? `${neg ? "negative " : ""}product target ${asin}` : `${neg ? "negative " : ""}target ${id}`;
  return { kind: isKw ? "KEYWORD" : "TARGET", id, at, adProduct: AD_PRODUCT(r.ad_campaign_type), campaignId: s(r.ad_campaign_id) || undefined, entity: label,
    fields: { state: s(r.ad_target_state).toUpperCase() || undefined, bid: neg ? undefined : money(num(r.ad_target_bid)) } };
}

const AREA: Record<string, LogArea> = { state: "state", budget: "budget", bid: "bid", name: "campaign", placement: "placement", strategy: "campaign" };
const FIELD_WORD: Record<string, string> = { state: "on/off", budget: "daily budget", bid: "bid", name: "name", placement: "placement adjustments", strategy: "bid strategy" };

/**
 * Consecutive observations of each entity → what changed between them. `names` maps campaign id → name for context.
 * Each change: at = the observation that first showed it, raw.seenFrom = the one before (the change is in between).
 */
export function settingsEntries(tables: { campaigns?: Row[]; adGroups?: Row[]; targets?: Row[] }, ctx: { workspaceId: string; accountId: string; names?: Map<string, string> }): LogEntry[] {
  const obs = [
    ...(tables.campaigns ?? []).map(campaignObs), ...(tables.adGroups ?? []).map(adGroupObs), ...(tables.targets ?? []).map(targetObs),
  ].filter((o): o is Obs => !!o);
  const by = new Map<string, Obs[]>();
  for (const o of obs) { const k = `${o.kind === "KEYWORD" ? "TARGET" : o.kind}|${o.id}`; if (!by.has(k)) by.set(k, []); by.get(k)!.push(o); }
  const out: LogEntry[] = [];
  const campaignNames = new Map(ctx.names ?? []);
  for (const o of obs) if (o.kind === "CAMPAIGN" && o.fields.name) campaignNames.set(o.id, o.fields.name);
  for (const list of by.values()) {
    list.sort((a, b) => a.at.localeCompare(b.at));
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (a.at === b.at) continue;
      for (const f of Object.keys(b.fields) as (keyof Obs["fields"])[]) {
        const from = a.fields[f], to = b.fields[f];
        if (from == null || to == null || from === to) continue;
        if (f === "name" && b.kind === "CAMPAIGN" && from.toLowerCase() === to.toLowerCase()) continue;
        const campaign = b.campaignId ? campaignNames.get(b.campaignId) : undefined;
        const short = b.adProduct ? SHORT[b.adProduct] : undefined;
        out.push({
          id: logId("s", ctx.accountId, b.kind, b.id, f, from, to, b.at), workspaceId: ctx.workspaceId, accountId: ctx.accountId, at: b.at,
          area: f === "state" && /NEGATIVE/i.test(b.entity) ? "negative" : AREA[f], entity: b.kind === "CAMPAIGN" ? (f === "name" ? `campaign renamed (${short ?? "ads"})` : b.entity) : b.entity,
          entityId: b.id, campaign, campaignId: b.campaignId, from, to, source: "snapshot_diff",
          raw: { feed: "ads_settings", field: f, fieldWord: FIELD_WORD[f], entityType: b.kind, adProduct: b.adProduct, seenFrom: a.at },
        });
      }
    }
  }
  return out.sort((x, y) => y.at.localeCompare(x.at));
}
