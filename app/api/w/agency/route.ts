import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { hasAccess } from "@/lib/access";
import { loadWorkspace } from "@/lib/workspace";
import { permit, whoIsActing } from "@/lib/roles";
import { displayName } from "@/lib/team";
import { signLink } from "@/lib/agency/links";
import { safeColor, safeLogo } from "@/lib/agency/report";
import { EMAIL_RE } from "@/lib/leads";
import { SITE } from "@/lib/site";

/**
 * Agency settings (owner, or approvers where noted):
 *  - white_label {name, logoUrl, color}             owner: the agency's brand on portals, PDFs, report emails
 *  - portal {accountId, revoke?}                    approver: a client's read-only portal link (new link revokes old)
 *  - schedule {accountId, to[], day | off}          approver: weekly client report email
 *  - invite {revoke?}                               owner: a link a client opens to connect their Amazon here
 * Every change is written to the control log.
 */
type Body = { t?: string; op?: string; accountId?: string; revoke?: boolean; name?: string; logoUrl?: string; color?: string; to?: unknown; day?: number; off?: boolean };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && typeof b.t === "string" ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Start Rocco to use agency features." }, { status: 402 });
  const no = await permit(ws, b.op === "white_label" || b.op === "invite" ? "admin" : "approve");
  if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 });
  const me = await whoIsActing(ws);
  const by = me.email ? displayName(ws, me.email) : "the team's private link";
  const at = new Date().toISOString();
  const log = (what: string, a?: { id: string; name: string }) => { ws.controlLog = [...(ws.controlLog ?? []), { at, by, what, ...(a ? { accountId: a.id, account: a.name } : {}) }].slice(-500); };
  const acct = b.accountId ? ws.amazon?.accounts?.find((a) => a.id === b.accountId) : undefined;
  let out: Record<string, unknown> = {};

  if (b.op === "white_label") {
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (b.logoUrl && !safeLogo(b.logoUrl)) return NextResponse.json({ ok: false, error: "The logo needs to be an https:// image link." }, { status: 400 });
    if (b.color && safeColor(b.color) !== b.color) return NextResponse.json({ ok: false, error: "Colour should look like #1f3a5f." }, { status: 400 });
    ws.whiteLabel = { name: name || undefined, logoUrl: b.logoUrl || undefined, color: b.color || undefined };
    if (name) ws.agencyName = name;
    log("changed the white-label brand");
    out = { whiteLabel: ws.whiteLabel };
  } else if (b.op === "portal") {
    if (!acct) return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
    const v = (ws.portals?.[acct.id]?.v ?? 0) + 1;
    ws.portals = { ...(ws.portals ?? {}), [acct.id]: { v, createdAt: at, by } };
    log(b.revoke ? "turned off the client portal link" : "made a new client portal link (older links stop working)", acct);
    const code = b.revoke ? null : signLink("portal", { ws: ws.id, account: acct.id, v });
    out = { url: code ? `${SITE.url}/c/${code}` : null };
  } else if (b.op === "schedule") {
    if (!acct) return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
    const rest = { ...(ws.clientReports ?? {}) };
    if (b.off) { delete rest[acct.id]; ws.clientReports = rest; log("stopped the weekly client report email", acct); }
    else {
      const to = [...new Set((Array.isArray(b.to) ? b.to : String(b.to ?? "").split(/[,\s]+/)).map((x) => String(x).trim().toLowerCase()).filter((x) => EMAIL_RE.test(x)))].slice(0, 5);
      const day = Number(b.day);
      if (!to.length) return NextResponse.json({ ok: false, error: "Add at least one email." }, { status: 400 });
      if (!Number.isInteger(day) || day < 0 || day > 6) return NextResponse.json({ ok: false, error: "Pick a weekday." }, { status: 400 });
      ws.clientReports = { ...rest, [acct.id]: { to, day, by, lastSentAt: rest[acct.id]?.lastSentAt } };
      log(`set the weekly client report to ${to.length} recipient${to.length === 1 ? "" : "s"}`, acct);
    }
    out = { schedule: ws.clientReports?.[acct.id] ?? null };
  } else if (b.op === "invite") {
    const v = (ws.clientInvite?.v ?? 0) + 1;
    ws.clientInvite = { v, createdAt: at, by };
    log(b.revoke ? "turned off the client invite link" : "made a new client invite link (older links stop working)");
    const code = b.revoke ? null : signLink("invite", { ws: ws.id, v, exp: Date.now() + 14 * 86_400_000 });
    out = { url: code ? `${SITE.url}/i/${code}` : null, expiresInDays: 14 };
  } else return NextResponse.json({ ok: false }, { status: 400 });

  await store.saveWorkspace(ws);
  return NextResponse.json({ ok: true, ...out });
}
