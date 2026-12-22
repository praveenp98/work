import { asPerson } from "./amazon/approve";
import { checkCopy, fetchListings, newEdit, updateBody, verifiedWrite, type Listing, type ListingEdit } from "./listings";
import { undoDetail } from "./ai-details-account";
import { LIMIT_MSG, spend } from "./security";
import type { ConnectedAccount, Store, Workspace } from "./store/types";

/**
 * The one path that changes a listing's title, bullets or backend search terms (Products page and the Rocco connector):
 * read the live listing, check the new text, Amazon's validation preview, the change, and the old value saved so Undo
 * puts it back. Saves the workspace on success.
 */
export type CopyField = "title" | "bullets" | "keywords";

export async function writeListingField(store: Store, ws: Workspace, account: ConnectedAccount, sku: string, field: CopyField, value: unknown, by: string, cur?: Listing): Promise<{ ok: boolean; edit?: ListingEdit; warnings?: string[]; error?: string; status?: number }> {
  if (!(await spend(store, ws, "writes", 1))) return { ok: false, error: LIMIT_MSG.writes, status: 429 };
  cur ??= (await fetchListings(account.id, [sku])).listings[0];
  if (!cur) return { ok: false, error: "Couldn't read the listing from Amazon right now, so nothing was changed." };
  const after: string | string[] = field === "bullets" ? (Array.isArray(value) ? value.map((v) => String(v).trim()).filter(Boolean) : String(value ?? "").split(/\n+/).map((v) => v.trim()).filter(Boolean)) : String(value ?? "").trim();
  const problem = field === "keywords" ? (new TextEncoder().encode(String(after)).length > 249 ? "Backend search terms must stay under 250 bytes." : null) : checkCopy(field, after);
  if (problem) return { ok: false, error: problem, status: 400 };
  const before = field === "keywords" ? cur.keywords : field === "title" ? cur.title : cur.bullets;
  const key = `rocco:${ws.id}:list:${sku}:${field}:${JSON.stringify(after).length}:${Date.now().toString(36)}`;
  const res = await asPerson(store, ws, () => verifiedWrite(account.id, updateBody(sku, account.country, field, after), key));
  const edit = newEdit({ account: account.id, sku, asin: cur.asin, by, field, productType: cur.productType, before, after, status: res.ok ? (res.pending ? "pending" : "applied") : "failed", actionId: res.actionId, error: res.error });
  if (res.ok) { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), listingEdits: [...(ws.amazon?.listingEdits ?? []), edit].slice(-300) }; await store.saveWorkspace(ws); }
  return { ok: res.ok, edit, warnings: res.warnings, error: res.error };
}

export async function undoListingEdit(store: Store, ws: Workspace, account: ConnectedAccount, editId: string): Promise<{ ok: boolean; error?: string; status?: number }> {
  const e = ws.amazon?.listingEdits?.find((x) => x.id === editId && x.account === account.id);
  if (!e || e.status === "undone") return { ok: false, error: "Nothing to undo.", status: 400 };
  if (e.field === "attribute" && !e.sent?.length) return { ok: false, error: "Attribute fixes can't be reverted automatically. Change it back in Seller Central if you need to.", status: 400 };
  if (!(await spend(store, ws, "writes", 1))) return { ok: false, error: LIMIT_MSG.writes, status: 429 };
  if (e.field === "attribute") return undoDetail(store, ws, account, e);
  const res = await asPerson(store, ws, () => verifiedWrite(account.id, updateBody(e.sku, account.country, e.field as CopyField, e.before), `rocco:${ws.id}:undo:${e.id}`));
  if (res.ok) { e.status = "undone"; await store.saveWorkspace(ws); }
  return { ok: res.ok, error: res.error };
}
