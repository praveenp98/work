import { modeFor, regionFromRequest } from "@/lib/region";
import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { AUDIT_IP_LIMIT, auditTier, canStartAudit, startAudit, noteAuditPlan } from "@/lib/free-audit";
import { clientIp } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { hireUrl } from "@/lib/paywall";
import { attachPartner, readPartnerCookie } from "@/lib/partners";
import { googleUser } from "@/lib/google";
import { setSession, TEAM } from "@/lib/session";
import { teamForUser } from "@/lib/signin";
import { SITE } from "@/lib/site";
import { getStore } from "@/lib/store";
import { hostOf, identifyServer, planOf, trackServer } from "@/lib/track-server";
import { unseal } from "@/lib/vault";

/**
 * Google sends the person back here. Verify the state, read the verified email, find or create their team, set the
 * session cookies. Pay at signup (like localseo.to): an unpaid team that tapped Hire goes straight to checkout, tagged with
 * their team; after paying, /welcome opens their page to connect Amazon. Plain sign-in opens their page.
 */
export const dynamic = "force-dynamic";

const back = (why: string) => NextResponse.redirect(`${SITE.url}/?signin=${why}`);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const cookie = (name: string) => req.headers.get("cookie")?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
  let st: { i?: string; p?: string; n?: string; x?: number; t?: string; s?: number; to?: string } = {};
  try { st = JSON.parse(unseal(u.searchParams.get("state") ?? "") ?? "{}"); } catch { /* bad state */ }
  if (!st.n || st.n !== cookie("rocco_gstate") || !st.x || st.x < Date.now()) return back("expired");
  const code = u.searchParams.get("code");
  if (!code) return back("cancelled");
  const user = await googleUser(code);
  if (!user) return back("failed");
  const store = getStore();
  if (!store) return back("off");

  const browserTeam = unseal(decodeURIComponent(cookie(TEAM) ?? ""));
  const { ws, token, created } = await teamForUser(store, user.email, browserTeam, user.name);
  identifyServer(req.headers.get("cookie"), ws.id);
  trackServer(ws.id, created ? "signed_up" : "signed_in", { intent: st.i ?? "signin" });
  const tagged = attachPartner(ws, readPartnerCookie(req.headers.get("cookie"))); // sent by a partner: tag before checkout
  if (!ws.mode || tagged) { ws.mode ??= modeFor(regionFromRequest(req)); await store.saveWorkspace(ws); } // US: Claude; elsewhere: report inbox // prefilled at checkout
  // "See my account free first": start the read-only audit (once per team, a few per IP a day). Over the IP limit the
  // page still opens, with the plan step and the free-audit button (which says to try later).
  if (st.i === "audit" && canStartAudit(ws) && (await allowShared(`audit:${clientIp(req.headers)}`, AUDIT_IP_LIMIT.max, AUDIT_IP_LIMIT.windowMs)) && startAudit(ws, new Date(), auditTier(st.t))) {
    await store.saveWorkspace(ws);
    trackServer(ws.id, "audit_started", { method: "google", host: hostOf(req), plan: planOf(ws), ...(st.t ? { tier: st.t } : {}) });
  } else if (st.i === "audit" && auditTier(st.t) && ws.audit && !ws.audit.tier && !ws.tier && startAudit(ws, new Date(), "reseller")) await store.saveWorkspace(ws); // running audit, tapped again from /reseller
  // Connect first, pay at the first approval: a plan button anywhere (pricing, reseller, agency) starts the audit
  // with that plan remembered, so the first approval opens that exact checkout.
  if (st.i === "audit" && ws.audit && !hasAccess(ws)) { const before = JSON.stringify(ws.audit); noteAuditPlan(ws, st.p, st.s); if (JSON.stringify(ws.audit) !== before) await store.saveWorkspace(ws); }
  const res = NextResponse.redirect(st.to === "tactics" && st.i === "signin" ? `${SITE.url}/tactics` : st.i === "hire" && !hasAccess(ws) && st.p ? hireUrl(ws, st.p === "monthly" || st.p === "reseller_annual" || st.p === "reseller_monthly" || st.p === "agency_annual" || st.p === "agency_monthly" ? st.p : "annual", st.s) : `${SITE.url}/w/${token}` /* no plan picked yet: the plan step */);
  setSession(res, { email: user.email, name: user.name, sub: user.sub }, token);
  res.cookies.set("rocco_gstate", "", { path: "/api/auth/google", maxAge: 0 });
  return res;
}
