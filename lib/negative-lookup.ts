import Papa from "papaparse";
import { exportCsv, findSource, type Pull } from "./datadoe-sync";

/**
 * Amazon doesn't return an ID when DataDoe adds a negative (Dec 8: the result is counts and messages only), so Undo
 * finds it in DataDoe's daily targets table: same ad group, negative, enabled, same keyword (or ASIN) and match type.
 * The table refreshes daily, so a negative added today may only be found tomorrow. One export (2 DataDoe tokens).
 */
const TARGETS: Pull = {
  kind: "sp_campaign", table: "amazon_ads_targets_raw", query: "ad targets raw", days: 1, shape: "daily", optional: true,
  cols: { ad_target_id: "id", ad_group_id: "gid", ad_target_negative: "neg", ad_target_state: "st", ad_target_match_type: "mt", ad_target_keyword: "kw", ad_target_asin: "asin" },
};

export function matchNegative(rows: Record<string, string>[], adGroupId: string, target: string, product: boolean): string | undefined {
  const t = target.trim().toLowerCase();
  return rows.find((r) => r.gid === adGroupId && String(r.neg).toLowerCase() === "true" && r.st === "ENABLED"
    && (product ? (r.asin ?? "").toLowerCase() === t : (r.kw ?? "").toLowerCase() === t && /EXACT/i.test(r.mt ?? "")))?.id;
}

export async function findNegativeId(accountId: string, adGroupId: string, target: string, product: boolean): Promise<string | undefined> {
  const src = await findSource(accountId, TARGETS);
  if (!src) return undefined;
  const rows = Papa.parse<Record<string, string>>(await exportCsv(accountId, src, TARGETS), { header: true, skipEmptyLines: true }).data;
  return matchNegative(rows, adGroupId, target, product);
}
