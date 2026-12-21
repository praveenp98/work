import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { datadoeOn } from "@/lib/datadoe";
import { withAmazon } from "@/lib/amazon/guard";
import { activeStops, stoppedFor } from "@/lib/amazon/stops";
import { accountDue, planAccount } from "@/lib/listing-calendar";
import { can } from "@/lib/tier";
import { secretOk } from "@/lib/security";
import { getStore } from "@/lib/store";

/**
 * Listing calendar, daily (Vercel Cron, see vercel.json): for each paying team's Seller Central accounts, plan the
 * best sellers' listings when a plan is due (a new month, or 21 days before a gifting or peak moment) and check live
 * changes after 14 and 28 days. Read only: DataDoe exports + the live listing. Nothing changes in Amazon here; every
 * change waits for the seller's yes on the Listing calendar page or in Claude. Runs on its own (not inside the
 * morning pull) so three extra exports per account never push the morning jobs past their time limit.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const BUDGET_MS = 240_000;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && !secretOk(req.headers.get("authorization")?.replace(/^Bearer\s+/i, ""), secret)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!secret && process.env.NODE_ENV === "production") return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  const store = getStore();
  if (!store || !datadoeOn()) return NextResponse.json({ ok: false }, { status: 503 });
  const t0 = Date.now(), now = new Date();
  const stops = await activeStops(store);
  let planned = 0, checked = 0, left = 0;
  for (const ws0 of await store.listAmazonWorkspaces()) {
    if (!hasAccess(ws0) || !can(ws0, "listings_copy")) continue;
    const ws = (await store.getWorkspaceById(ws0.id)) ?? ws0;
    for (const a of ws.amazon?.accounts ?? []) {
      if (a.accountType === "VENDOR" || stoppedFor(stops, { workspaceId: ws.id, accountIds: [a.id] }) || !accountDue(ws, a, now)) continue;
      if (Date.now() - t0 > BUDGET_MS) { left++; continue; } // the rest go tomorrow
      try {
        const r = await withAmazon(store, ws, { by: "system", why: "read" }, () => planAccount(store, ws.id, a, now));
        planned += r.planned.length; checked += r.checked.length;
      } catch (e) { console.warn(`[listing-calendar] ${a.id}: ${String(e).slice(0, 120)}`); }
    }
  }
  return NextResponse.json({ ok: true, planned, checked, left });
}
