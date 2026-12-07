import { NextResponse } from "next/server";
import { secretOk } from "@/lib/security";
import { getStore } from "@/lib/store";
import { hasAccess } from "@/lib/access";
import { buildClientReport, reportEmailHtml, reportPdf } from "@/lib/agency/report";
import { signLink } from "@/lib/agency/links";
import { emailOn, sendEmail } from "@/lib/email";
import { stoppedFor, activeStops } from "@/lib/amazon/stops";
import { SITE } from "@/lib/site";

/**
 * Weekly client reports (Vercel Cron, daily; see vercel.json): for each account whose weekday is today and that hasn't
 * had one in 6 days, build that account's report (its data only), attach the PDF and send it in the agency's name.
 * Off unless email is configured (lib/email.ts). A stopped account or organisation gets nothing.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && !secretOk(req.headers.get("authorization")?.replace(/^Bearer\s+/i, ""), secret)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!secret && process.env.NODE_ENV === "production") return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  const store = getStore();
  if (!store) return NextResponse.json({ ok: false }, { status: 503 });
  if (!emailOn()) return NextResponse.json({ ok: true, skipped: "email off" });
  const now = new Date();
  const stops = await activeStops(store);
  let sent = 0, failed = 0;
  for (const ws0 of await store.listAmazonWorkspaces()) {
    if (!ws0.clientReports || !hasAccess(ws0)) continue;
    const ws = (await store.getWorkspaceById(ws0.id)) ?? ws0;
    let dirty = false;
    for (const [accountId, s] of Object.entries(ws.clientReports ?? {})) {
      if (s.day !== now.getUTCDay()) continue;
      if (s.lastSentAt && now.getTime() - new Date(s.lastSentAt).getTime() < 6 * 86_400_000) continue;
      if (stoppedFor(stops, { workspaceId: ws.id, accountIds: [accountId] })) continue;
      const r = await buildClientReport(store, ws, accountId, now);
      if (!r) continue;
      const p = ws.portals?.[accountId];
      const code = p ? signLink("portal", { ws: ws.id, account: accountId, v: p.v }) : null;
      const res = await sendEmail({ to: s.to, fromName: r.agency, subject: `${r.account}: weekly report (${r.period.from} – ${r.period.to})`, html: reportEmailHtml(r, code ? `${SITE.url}/c/${code}` : undefined), attachments: [{ filename: `${r.account.replace(/[^A-Za-z0-9]+/g, "-").slice(0, 40) || "report"}-weekly.pdf`, content: reportPdf(r) }] });
      if (res.ok) { s.lastSentAt = now.toISOString(); dirty = true; sent++; } else { failed++; console.warn(`[client-reports] ${ws.id}/${accountId}: ${res.error}`); }
    }
    if (dirty) await store.saveWorkspace(ws);
  }
  return NextResponse.json({ ok: true, sent, failed });
}
