import { NextResponse } from "next/server";
import { BUYBOX_TTL_H, fresh } from "@/lib/reseller";
import { checkBuyBox, pullStock, resellerView } from "@/lib/reseller-amazon";
import { LIMIT_MSG, spend } from "@/lib/security";
import { resellerCtx } from "./ctx";

/**
 * Reseller jobs for one Amazon account (lib/reseller.ts): Buy Box, aged stock, stock running out, min/max table.
 *  { t, account }                    cached view; fetches what's missing (stock once, Buy Box when older than 6h)
 *  { t, account, refresh: "buybox" } check the Buy Box now
 *  { t, account, refresh: "stock" }  re-read FBA Inventory Health now
 * Every fetch costs DataDoe tokens, so it counts against LIMITS.resellerReads (8 a day per team).
 */
export const maxDuration = 180;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; refresh?: "buybox" | "stock" };
  const c = await resellerCtx(b, "buybox");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  let note: string | undefined;

  const needStock = b.refresh === "stock" || !ws.reseller?.stock?.[account.id];
  if (needStock) {
    if (!(await spend(store, ws, "resellerReads", 1))) note = LIMIT_MSG.resellerReads;
    else {
      const s = await pullStock(account.id).catch((e: unknown) => ({ error: e instanceof Error ? e.message.slice(0, 160) : "failed" }));
      if ("error" in s) note = s.error;
      else {
        const f = (await store.getWorkspaceById(ws.id)) ?? ws;
        f.reseller = { ...(f.reseller ?? {}), stock: { ...(f.reseller?.stock ?? {}), [account.id]: { at: new Date().toISOString(), sellerId: s.sellerId, rows: s.rows } } };
        await store.saveWorkspace(f);
        ws.reseller = f.reseller;
      }
    }
  }

  const bb = ws.reseller?.buybox?.[account.id];
  const stale = !fresh(bb?.at, BUYBOX_TTL_H) || (needStock && !note);
  if (ws.reseller?.stock?.[account.id] && (b.refresh === "buybox" || (stale && b.refresh !== "stock"))) {
    if (!(await spend(store, ws, "resellerReads", 1))) note ??= LIMIT_MSG.resellerReads;
    else await checkBuyBox(store, ws, account).catch(() => undefined);
  }

  const view = resellerView(ws, account, await store.listActions(ws.id, { limit: 200 }));
  return NextResponse.json({ ok: true, ...view, note });
}
