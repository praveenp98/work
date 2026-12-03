import { NextResponse } from "next/server";
import { allowShared } from "@/lib/limits";
import { createCheckoutSession } from "@/lib/payments";
import { SITE } from "@/lib/site";

/**
 * Rocco Agency checkout (Dec 3): turns the agency link from lib/payments.ts checkoutUrl into a Dodo Checkout Session
 * with the exact number of accounts (product_cart quantity), then redirects to Dodo's hosted checkout. Nothing is
 * charged here. Metadata (ref = team, partner, plan, tier, seats, addon) rides on the session like the static links.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!(await allowShared(`checkout:${ip}`, 20, 10 * 60_000))) return NextResponse.redirect(`${SITE.url}/agency?busy=1`, 303);
  const product = u.searchParams.get("product") ?? "";
  const quantity = Math.max(1, Math.min(10_000, Math.floor(Number(u.searchParams.get("quantity")) || 1)));
  const metadata: Record<string, string> = {};
  for (const [k, v] of u.searchParams) if (k.startsWith("metadata_") && v) metadata[k.slice(9)] = v.slice(0, 200);
  const ret = u.searchParams.get("redirect_url") ?? `${SITE.url}/welcome`;
  const url = await createCheckoutSession({
    product, quantity, metadata,
    email: u.searchParams.get("email") ?? undefined,
    returnUrl: ret.startsWith(SITE.url) ? ret : `${SITE.url}/welcome`,
  });
  return NextResponse.redirect(url ?? `${SITE.url}/agency?soon=1`, 303);
}
