import { NextResponse } from "next/server";
import { secretOk } from "@/lib/security";
import { getStore } from "@/lib/store";
import { hasAccess } from "@/lib/access";
import { checkHealth } from "@/lib/extra-data";
import { notifyTeam } from "@/lib/notify";
import { activeStops, stoppedFor } from "@/lib/amazon/stops";
import { withAmazon } from "@/lib/amazon/guard";

/**
 * Daily account health check (Vercel Cron, see vercel.json): for each paying team's Seller Central accounts, one
 * DataDoe export of Amazon's Account Health (2 DataDoe tokens) and a text to the team for each new problem.
 * Only accounts where the table is switched on in DataDoe return data; the rest are skipped quietly.
 * A stopped account or organisation is skipped.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && !secretOk(req.headers.get("authorization")?.replace(/^Bearer\s+/i, ""), secret)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!secret && process.env.NODE_ENV === "production") return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  const store = getStore();
  if (!store) return NextResponse.json({ ok: false }, { status: 503 });
  const stops = await activeStops(store);
  let checked = 0, alerts = 0;
  for (const ws0 of await store.listAmazonWorkspaces()) {
    if (!hasAccess(ws0)) continue;
    const ws = (await store.getWorkspaceById(ws0.id)) ?? ws0;
    for (const a of ws.amazon?.accounts ?? []) {
      if (a.accountType === "VENDOR" || stoppedFor(stops, { workspaceId: ws.id, accountIds: [a.id] })) continue;
      // Tables that aren't switched on answer "not in DataDoe" without an export; don't keep asking every day.
      const last = ws.extra?.[a.id]?.health;
      if (last?.error && /switched on/.test(last.error) && Date.now() - new Date(last.at).getTime() < 7 * 86_400_000) continue;
      try {
        alerts += await withAmazon(store, ws, { by: "system", why: "read" }, () => checkHealth(store, ws, a.id, { notify: (w, lines) => notifyTeam(store, w, lines) }));
        checked++;
      } catch (e) { console.warn(`[health] ${a.id}: ${String(e).slice(0, 120)}`); }
    }
  }
  return NextResponse.json({ ok: true, checked, alerts });
}
