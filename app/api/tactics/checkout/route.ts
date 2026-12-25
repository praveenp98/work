import { NextResponse } from "next/server";
import { clientIp, fromOurSite, looksLikeBot } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { attachPartner, readPartnerCookie } from "@/lib/partners";
import { tacticsUrl } from "@/lib/payments";
import { modeFor, regionFromRequest } from "@/lib/region";
import { SITE } from "@/lib/site";
import { getStore } from "@/lib/store";
import { hasLibrary } from "@/lib/tactics";
import { identifyServer, trackServer } from "@/lib/track-server";
import { seal, unseal } from "@/lib/vault";
import { createWorkspace, ensureLinkCode, loadWorkspace, rememberToken } from "@/lib/workspace";

/**
 * Buy the tactics library: use this browser's team or make one, remember it in the sealed cookie, answer with the Dodo
 * checkout link tagged with it. Someone who already has the library is sent to it, never charged twice.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const h = req.headers;
  if (h.get("x-rocco-tap") !== "1" || !fromOurSite(h, SITE.domain) || looksLikeBot(h)) return NextResponse.json({ ok: false, error: "Please use the button on the page." }, { status: 403 });
  if (!(await allowShared(`tactics-buy:${clientIp(h)}`, 6, 10 * 60_000))) return NextResponse.json({ ok: false, error: "Too many tries. Give it a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = body?.plan === "monthly" ? "monthly" : "annual";
  const store = getStore();
  if (!store || !tacticsUrl({ ref: "check", plan })) return NextResponse.json({ ok: false, error: "Checkout isn't open right now. Email human@rocco.works and I'll sort it out." }, { status: 503 });

  const cookie = h.get("cookie")?.match(/(?:^|;\s*)rocco_team=([^;]+)/)?.[1];
  let token = unseal(cookie ? decodeURIComponent(cookie) : undefined);
  let ws = token ? await loadWorkspace(store, token) : null;
  if (ws && hasLibrary(ws)) return NextResponse.json({ ok: true, url: "/tactics" });
  const created = !ws;
  if (!ws) {
    const c = await createWorkspace(store);
    await rememberToken(store, c.ws, c.token);
    await ensureLinkCode(store, c.ws);
    ({ ws, token } = c);
  }
  attachPartner(ws, readPartnerCookie(h.get("cookie")));
  ws.mode ??= modeFor(regionFromRequest(req));
  await store.saveWorkspace(ws);
  identifyServer(h.get("cookie"), ws.id);
  if (created) trackServer(ws.id, "signed_up", { intent: "tactics", method: "checkout" });
  const sealed = seal(token!);
  // Without the cookie the buyer would come back to a locked library: better no checkout than that.
  if (!sealed) return NextResponse.json({ ok: false, error: "Checkout isn't open right now. Email human@rocco.works and I'll sort it out." }, { status: 503 });
  const res = NextResponse.json({ ok: true, url: tacticsUrl({ ref: ws.id, plan, email: ws.ownerVerified ? ws.ownerEmail : undefined, partner: ws.partner }) });
  res.cookies.set("rocco_team", sealed, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 180 * 86_400 });
  return res;
}
