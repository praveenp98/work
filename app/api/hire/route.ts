import { modeFor, regionFromRequest } from "@/lib/region";
import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { hireUrl } from "@/lib/paywall";
import { clientIp, fromOurSite, looksLikeBot } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { AUDIT_IP_LIMIT, auditTier, canStartAudit, startAudit, noteAuditPlan } from "@/lib/free-audit";
import { hostOf, identifyServer, planOf, trackServer } from "@/lib/track-server";
import { SITE } from "@/lib/site";
import { attachPartner, readPartnerCookie } from "@/lib/partners";
import { getStore } from "@/lib/store";
import { cleanSeats, cleanLogSeats } from "@/lib/tier";
import { seal, unseal } from "@/lib/vault";
import { createWorkspace, ensureLinkCode, loadWorkspace, rememberToken } from "@/lib/workspace";

/**
 * "Hire Rocco" without Google sign-in (fallback): on a real tap, create the team's Rocco (or reuse the one this
 * browser already has), remember it in a sealed cookie, and send them to checkout tagged with that team (pay at signup),
 * or to their page if they already pay. intent "audit" starts the free read-only audit instead (lib/free-audit.ts).
 * The workspace key never goes to Dodo.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const h = req.headers;
  const why = h.get("x-rocco-tap") !== "1" ? "no tap" : !fromOurSite(h, SITE.domain) ? "not from rocco.works" : looksLikeBot(h);
  if (why) return NextResponse.json({ ok: false, error: why }, { status: 403 });
  if (!(await allowShared(`hire:${clientIp(h)}`, 6, 10 * 60_000))) return NextResponse.json({ ok: false, error: "Too many tries. Give it a minute." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { email?: unknown; plan?: unknown; intent?: unknown; tier?: unknown; seats?: unknown };
  const audit = body.intent === "audit"; // "See my account free first" (no Google): the free read-only audit
  const email = typeof body.email === "string" && /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(body.email.trim()) ? body.email.trim().toLowerCase() : undefined;
  // Free audits cost a DataDoe export set each: a few per IP a day (checked before anything is created).
  if (audit && !(await allowShared(`audit:${clientIp(h)}`, AUDIT_IP_LIMIT.max, AUDIT_IP_LIMIT.windowMs))) return NextResponse.json({ ok: false, error: "Too many free audits from here today. Try again tomorrow, or hire Rocco." }, { status: 429 });
  const store = getStore();
  if (!store) return NextResponse.json({ ok: false, url: "/pricing" });

  // Reuse this browser's Rocco if it has one (from a text link or an earlier tap), else make a new one.
  const cookie = h.get("cookie")?.match(/(?:^|;\s*)rocco_team=([^;]+)/)?.[1];
  let token = unseal(cookie ? decodeURIComponent(cookie) : undefined);
  let ws = token ? await loadWorkspace(store, token) : null;
  const created = !ws;
  if (!ws) {
    const c = await createWorkspace(store);
    await rememberToken(store, c.ws, c.token);
    await ensureLinkCode(store, c.ws);
    token = c.token;
    ws = c.ws;
  }
  // A typed email is not proof of anything: it only prefills checkout. Ownership comes from Google sign-in.
  if (email && !ws.ownerEmail) ws.checkoutEmail = email;
  attachPartner(ws, readPartnerCookie(h.get("cookie"))); // sent by a partner: the code rides along to checkout
  if (!ws.mode) ws.mode = modeFor(regionFromRequest(req)); // US: Claude; elsewhere: report inbox
  // Same person in PostHog as this browser's visit (lib/track-server.ts), then the signup itself.
  identifyServer(h.get("cookie"), ws.id);
  if (created) trackServer(ws.id, "signed_up", { intent: audit ? "audit" : "hire", method: "email" });
  if (audit && canStartAudit(ws) && startAudit(ws, new Date(), auditTier(body.tier))) trackServer(ws.id, "audit_started", { method: "email", host: hostOf(req), plan: planOf(ws), ...(auditTier(body.tier) ? { tier: "reseller" } : {}) });
  else if (audit && auditTier(body.tier)) startAudit(ws, new Date(), "reseller"); // running audit, tapped again from /reseller
  if (audit && ws.audit && !hasAccess(ws)) noteAuditPlan(ws, typeof body.plan === "string" ? body.plan : null, typeof body.plan === "string" && body.plan.startsWith("agency_") ? cleanSeats(body.seats) : typeof body.plan === "string" && body.plan.startsWith("logs_") ? cleanLogSeats(body.seats) : undefined); // connect first, pay at the first approval
  await store.saveWorkspace(ws);
  // Rocco Reseller (picked on /reseller): straight to its checkout, tagged with this team. Hire Rocco: the plan step.
  const reseller = !audit && (body.plan === "reseller_annual" || body.plan === "reseller_monthly") && !hasAccess(ws) ? body.plan : null;
  // Rocco Agency (picked on /agency, with how many accounts): straight to its checkout, quantity = accounts.
  const agency = !audit && (body.plan === "agency_annual" || body.plan === "agency_monthly") && !hasAccess(ws) ? body.plan : null;
  const res = NextResponse.json({ ok: true, url: agency ? hireUrl(ws, agency, cleanSeats(body.seats)) : reseller ? hireUrl(ws, reseller) : `/w/${token}` /* unpaid: the plan step (HireCard), then checkout */ });
  const sealed = seal(token!);
  if (sealed) res.cookies.set("rocco_team", sealed, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 180 * 86_400 });
  return res;
}
