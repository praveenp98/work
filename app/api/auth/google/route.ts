import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { googleAuthUrl, googleOn } from "@/lib/google";
import { SITE } from "@/lib/site";
import { seal } from "@/lib/vault";
import { cleanSeats, cleanLogSeats } from "@/lib/tier";

/**
 * Start "Continue with Google". intent=hire → after sign-in go straight to checkout (sign up → pay → set up).
 * intent=audit → start the free read-only audit (lib/free-audit.ts), then connect Amazon. intent=signin → open your Rocco. The state is sealed and bound to this browser by a short-lived nonce cookie.
 * Nothing is created until Google sends back a real, verified sign-in, so bots tapping this cost nothing.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const i = u.searchParams.get("intent");
  const intent = i === "hire" || i === "audit" ? i : "signin"; // audit: start the free read-only audit after sign-in
  if (!googleOn()) return NextResponse.redirect(`${SITE.url}/${intent === "hire" ? "pricing" : ""}?signin=off`);
  const n = randomBytes(16).toString("hex");
  const p = u.searchParams.get("plan");
  // none: the plan is picked after sign-up. reseller_*: Rocco Reseller, picked on /reseller (straight to its checkout).
  const plan = p === "monthly" || p === "annual" || p === "reseller_annual" || p === "reseller_monthly" || p === "agency_annual" || p === "agency_monthly" || p === "listings_annual" || p === "listings_monthly" || p === "logs_annual" || p === "logs_monthly" ? p : undefined;
  // Rocco Agency (picked on /agency): how many Amazon accounts → the checkout quantity.
  const s = plan?.startsWith("agency_") ? cleanSeats(u.searchParams.get("seats")) : plan?.startsWith("logs_") ? cleanLogSeats(u.searchParams.get("seats")) : undefined;
  // tier=reseller with intent=audit: the free audit started from /reseller (lib/free-audit.ts auditTier).
  const t = intent === "audit" && u.searchParams.get("tier") === "reseller" ? "reseller" : undefined;
  const state = seal(JSON.stringify({ i: intent, p: plan, n, x: Date.now() + 10 * 60_000, ...(t ? { t } : {}), ...(u.searchParams.get("to") === "tactics" ? { to: "tactics" } : {}), ...(s ? { s } : {}) }));
  if (!state) return NextResponse.redirect(`${SITE.url}/?signin=off`);
  const res = NextResponse.redirect(googleAuthUrl(state));
  res.cookies.set("rocco_gstate", n, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/auth/google", maxAge: 600 });
  return res;
}
