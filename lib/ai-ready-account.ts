import Papa from "papaparse";
import { aiShoppingCheck, shopperSearches, slim, type AiReady } from "./ai-ready";
import { exportCsv, findSource, splitBySeller } from "./datadoe-sync";
import { fetchListings } from "./listings";
import { PRO_PULLS } from "./pro-tactics";
import type { ConnectedAccount, Store, Workspace } from "./store/types";

/**
 * The AI shopping check for a product in a connected account (dashboard card + connector tool): the live listing from
 * Amazon (official listings API through DataDoe) and the full-sentence searches real shoppers typed for that ASIN
 * (Search Query Performance, one read-only export; skipped when the table is off). Saved in
 * ws.amazon.aiReady[account][asin or sku]. Changes nothing in Amazon. The caller spends the `aiChecks` limit.
 */
export async function aiCheckProduct(store: Store, ws: Workspace, account: ConnectedAccount, sku: string, now = new Date()): Promise<{ ok: true; result: AiReady } | { ok: false; error: string }> {
  const { listings, error } = await fetchListings(account.id, [sku]).catch(() => ({ listings: [], error: "read failed" }));
  const l = listings[0];
  if (!l) return { ok: false, error: error ? "Couldn't read that listing from Amazon right now. Try again in a minute." : "Rocco couldn't find that SKU in this account." };
  let searches: string[] = [];
  try {
    const src = await findSource(account.id, PRO_PULLS.sqp);
    if (src) {
      const csv = await exportCsv([account.id], src, PRO_PULLS.sqp, now);
      const rows = splitBySeller(Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data, [account.id]).get(account.id) ?? [];
      searches = shopperSearches(rows, l.asin);
    }
  } catch { /* SQP is optional: questions then come from the category */ }
  const r = await aiShoppingCheck({ listing: l, source: "account", searches, now });
  if (!r) return { ok: false, error: "Rocco couldn't run the check just now. Try again in a minute." };
  const key = l.asin || sku;
  const result: AiReady = { ...slim(r), sku };
  const fresh = (await store.getWorkspaceById(ws.id)) ?? ws;
  if (fresh.amazon) {
    const per = fresh.amazon.aiReady ?? {};
    fresh.amazon.aiReady = { ...per, [account.id]: { ...(per[account.id] ?? {}), [key]: result } };
    await store.saveWorkspace(fresh);
    ws.amazon = fresh.amazon;
  }
  return { ok: true, result };
}

/** Saved checks for an account, newest first. */
export const aiChecksOf = (ws: Workspace, accountId: string): AiReady[] =>
  Object.values(ws.amazon?.aiReady?.[accountId] ?? {}).sort((a, b) => b.at.localeCompare(a.at));
