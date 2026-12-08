import Papa from "papaparse";
import { runAction, waitForAction } from "./datadoe";
import { exportCsv, findSource, type Pull } from "./datadoe-sync";

/**
 * Amazon doesn't return an ID when DataDoe adds a negative (Dec 8: the result is counts and messages only), so Undo
 * finds it in DataDoe's daily targets table: same ad group, negative, enabled, same keyword (or ASIN) and match type.
 * First a live read of that ad group's negatives (AMAZON_ADS_TARGETS_FIND, works minutes after the change), then the
 * daily table as a fallback (2 DataDoe tokens).
 */
const TARGETS: Pull = {
  kind: "sp_campaign", table: "amazon_ads_targets_raw", query: "ad targets raw", days: 1, shape: "daily", optional: true,
  cols: { ad_target_id: "id", ad_group_id: "gid", ad_target_negative: "neg", ad_target_state: "st", ad_target_match_type: "mt", ad_target_keyword: "kw", ad_target_asin: "asin" },
};

/** The export comes back with DataDoe's column names (ad_group_id…): map them to the short names matchNegative reads. */
export function renameCols(rows: Record<string, string>[]): Record<string, string>[] {
  return rows.map((r) => Object.fromEntries(Object.entries(TARGETS.cols).map(([from, to]) => [to, r[from] ?? r[to] ?? ""])));
}

export function matchNegative(rows: Record<string, string>[], adGroupId: string, target: string, product: boolean): string | undefined {
  const t = target.trim().toLowerCase();
  return rows.find((r) => r.gid === adGroupId && String(r.neg).toLowerCase() === "true" && r.st === "ENABLED"
    && (product ? (r.asin ?? "").toLowerCase() === t : (r.kw ?? "").toLowerCase() === t && /EXACT/i.test(r.mt ?? "")))?.id;
}

/** Targets as AMAZON_ADS_TARGETS_FIND returns them → the short rows matchNegative reads. */
export function liveRows(targets: unknown): Record<string, string>[] {
  return (Array.isArray(targets) ? targets : []).map((t: { targetId?: string; adGroupId?: string; negative?: boolean; state?: string; targetDetails?: { keywordTarget?: { keyword?: string; matchType?: string }; productTarget?: { product?: { productId?: string } } } }) => ({
    id: String(t.targetId ?? ""), gid: String(t.adGroupId ?? ""), neg: String(!!t.negative), st: String(t.state ?? ""),
    mt: t.targetDetails?.keywordTarget?.matchType ? `NEGATIVE_${t.targetDetails.keywordTarget.matchType}` : "PRODUCT_EXACT",
    kw: t.targetDetails?.keywordTarget?.keyword ?? "", asin: t.targetDetails?.productTarget?.product?.productId ?? "",
  }));
}

/** Live read from Amazon (AMAZON_ADS_TARGETS_FIND, Dec 8): finds a negative made minutes ago. */
async function findLive(accountId: string, adGroupId: string, target: string, product: boolean): Promise<string | undefined> {
  const r = await runAction(accountId, "AMAZON_ADS_TARGETS_FIND", { targetQuery: { adGroupIdFilter: { include: [adGroupId] }, adProductFilter: { include: ["SPONSORED_PRODUCTS"] }, negativeFilter: { include: [true] }, maxResults: 100 } }, { idempotencyKey: `rocco:${accountId}:negfind:${adGroupId}:${Date.now()}` });
  const id = r.ok ? (r as { id?: string }).id : undefined;
  if (!id) return undefined;
  const w = await waitForAction(id, 15);
  return matchNegative(liveRows((w?.result as { targets?: unknown } | undefined)?.targets), adGroupId, target, product);
}

export async function findNegativeId(accountId: string, adGroupId: string, target: string, product: boolean): Promise<string | undefined> {
  const live = await findLive(accountId, adGroupId, target, product).catch(() => undefined);
  if (live) return live;
  const src = await findSource(accountId, TARGETS);
  if (!src) return undefined;
  const raw = Papa.parse<Record<string, string>>(await exportCsv(accountId, src, TARGETS), { header: true, skipEmptyLines: true }).data;
  return matchNegative(renameCols(raw), adGroupId, target, product);
}
