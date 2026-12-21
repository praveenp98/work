import { createHash } from "node:crypto";
import type { LogArea, LogEntry } from "./log-types";

/**
 * Amazon's own ads change history (DataDoe amazon_ads_entity_history: Sponsored Products and Sponsored Brands
 * campaigns, ad groups, ads, targets; state, bid and budget changes) → log entries. Any tool's change shows up here:
 * Seller Central, Helium 10, Amazon's MCPs, Rocco. Amazon doesn't say which tool, so these are "changed outside Rocco"
 * until a report or one of Rocco's own changes matches them (lib/rules/log-merge.ts). Sponsored Display isn't in it.
 */
export type HistoryRow = Record<string, unknown>;

export const logId = (...parts: (string | undefined)[]) => createHash("sha1").update(parts.map((p) => p ?? "").join("\u0001")).digest("hex").slice(0, 24);

type Kind = "bid" | "budget" | "state" | "created" | "name" | "placement" | "other";
/** Same mapping as lib/history.ts kindOf (kept here so the rules stay free of I/O imports). */
export function kindOf(change: string): Kind {
  const c = change.toUpperCase();
  if (/BID/.test(c)) return "bid";
  if (/BUDGET/.test(c)) return "budget";
  if (/STATUS|STATE/.test(c)) return "state";
  if (/CREAT/.test(c)) return "created";
  if (/NAME/.test(c)) return "name";
  if (/PLACEMENT/.test(c)) return "placement";
  return "other";
}
/** "3300.0" → "3300", "null"/"" → undefined, long values trimmed to 200 characters. */
export function cleanValue(v?: string): string | undefined {
  const x = String(v ?? "").trim();
  if (!x || x === "null" || x === "undefined") return undefined;
  if (/^-?\d+\.0+$/.test(x)) return x.replace(/\.0+$/, "");
  return x.length > 200 ? `${x.slice(0, 197)}…` : x;
}

const s = (v: unknown) => (v == null ? "" : String(v)).trim();

/** Keyword / target text out of the metadata column, when Amazon put it there (shape varies; read defensively). */
export function metaText(meta: unknown): string | undefined {
  const raw = s(meta);
  if (!raw) return undefined;
  try {
    const o = JSON.parse(raw) as unknown;
    const seen: string[] = [];
    const walk = (x: unknown) => {
      if (!x || typeof x !== "object") return;
      for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
        if (typeof v === "string" && /keyword.?text|targeting.?text|expression|keyword$|^text$|name$/i.test(k) && v.trim()) seen.push(v.trim());
        else if (typeof v === "object") walk(v);
      }
    };
    walk(o);
    return seen[0]?.slice(0, 120);
  } catch { return undefined; }
}

function areaOf(kind: Kind, type: string): LogArea {
  const t = type.toUpperCase();
  if (kind === "bid") return "bid";
  if (kind === "budget") return "budget";
  if (kind === "placement") return "placement";
  if (/NEGATIVE/.test(t)) return "negative";
  if (kind === "state") return "state";
  if (kind === "created") return /KEYWORD|TARGET/.test(t) ? "target" : "campaign";
  if (kind === "name") return "campaign";
  return "other";
}

const ENTITY: Record<string, string> = { CAMPAIGN: "campaign", AD_GROUP: "ad group", AD: "ad", KEYWORD: "keyword", TARGET: "target", PRODUCT_TARGET: "target", NEGATIVE_KEYWORD: "negative keyword", NEGATIVE_TARGET: "negative target", CAMPAIGN_NEGATIVE_KEYWORD: "negative keyword" };

export function historyEntries(rows: HistoryRow[], ctx: { workspaceId: string; accountId: string; names?: Map<string, string> }): LogEntry[] {
  const out: LogEntry[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    const at = s(r.ad_change_at_utc);
    if (!at || Number.isNaN(Date.parse(at))) continue;
    const type = s(r.ad_entity_type).toUpperCase();
    const change = s(r.ad_change_type);
    const kind = kindOf(change);
    const entityId = s(r.ad_entity_id) || undefined;
    const campaignId = s(r.ad_campaign_id) || (type === "CAMPAIGN" ? entityId : undefined) || undefined;
    const campaign = campaignId ? ctx.names?.get(campaignId) : undefined;
    const kindName = ENTITY[type] ?? (type ? type.toLowerCase().replace(/_/g, " ") : "item");
    const text = metaText(r.ad_change_metadata);
    const entity = type === "CAMPAIGN" ? (campaign ?? `campaign ${campaignId ?? ""}`.trim()) : text ? `${kindName} “${text}”` : `${kindName}${entityId ? ` ${entityId}` : ""}`;
    const from = cleanValue(s(r.ad_previous_value)), to = cleanValue(s(r.ad_new_value));
    const id = logId("h", ctx.accountId, entityId, change, at, to);
    if (seen.has(id)) continue;
    seen.add(id);
    const byRule = /RULE/i.test(change);
    out.push({
      id, workspaceId: ctx.workspaceId, accountId: ctx.accountId, at: new Date(at).toISOString(), area: areaOf(kind, type),
      entity, entityId, campaign, campaignId, from, to, source: "amazon_history",
      ...(byRule ? { tool: "Amazon budget rule" } : {}),
      raw: { entityType: type, changeType: change, adGroupId: s(r.ad_group_id) || undefined },
    });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
