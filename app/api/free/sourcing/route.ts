import { NextResponse } from "next/server";
import { datadoeOn } from "@/lib/datadoe";
import { clientIp, fromOurSite, looksLikeBot } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { PUBLIC_SOURCING, VERDICT, publicSourcingInput } from "@/lib/reseller";
import { publicSourcingAccount, sourcingCheck } from "@/lib/reseller-amazon";
import { SITE } from "@/lib/site";

/**
 * Free sourcing ROI check, no login (/free/sourcing-roi-check): { text } = up to 10 lines of ASIN, buy cost, prep,
 * inbound shipping. Same logic as the in-app check (lib/reseller.ts sourcingResults): Amazon's competitive summary for
 * the Buy Box price + Amazon's fee estimate at that price, through DataDoe, on ROCCO_PUBLIC_SOURCING_ACCOUNT (US).
 * Guards: a real tap from our own page (x-rocco-tap, Origin, no bot user agent), 5 checks a day per IP and 200 a day
 * for the whole site (lib/limits allowShared, across servers). Unset account → "temporarily unavailable".
 */
export const dynamic = "force-dynamic";
export const maxDuration = 90;
const DAY = 24 * 3_600_000;
const OFF = "The free sourcing check is temporarily unavailable. Try again later, or check up to 50 ASINs at a time inside Rocco Reseller.";

export async function POST(req: Request) {
  const h = req.headers;
  const why = h.get("x-rocco-tap") !== "1" ? "no tap" : !fromOurSite(h, SITE.domain) ? "not from rocco.works" : looksLikeBot(h);
  if (why) return NextResponse.json({ ok: false, error: why }, { status: 403 });
  const account = publicSourcingAccount();
  if (!account || !datadoeOn()) return NextResponse.json({ ok: false, error: OFF, off: true }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { text?: unknown };
  const p = publicSourcingInput(String(b.text ?? ""));
  if (!p.items.length) return NextResponse.json({ ok: false, error: p.errors[0] ?? "Paste one ASIN and its buy cost per line, e.g. B0HK36NFVG, 8.50", errors: p.errors }, { status: 400 });
  if (!(await allowShared(`srcfree:ip:${clientIp(h)}`, PUBLIC_SOURCING.perIpDay, DAY))) return NextResponse.json({ ok: false, error: `That's ${PUBLIC_SOURCING.perIpDay} free checks today. Come back tomorrow, or check up to 50 ASINs at a time with Rocco Reseller.`, limit: true }, { status: 429 });
  if (!(await allowShared("srcfree:all", PUBLIC_SOURCING.globalDay, DAY))) return NextResponse.json({ ok: false, error: "The free checker has hit today's limit for everyone. Try again tomorrow.", limit: true }, { status: 429 });
  const r = await sourcingCheck(account, "US", p.items);
  if (!r.ok) return NextResponse.json({ ok: false, error: "Amazon didn't answer just now. Try again in a minute." }, { status: 502 });
  return NextResponse.json({ ok: true, results: r.results, errors: p.errors, dropped: p.dropped, cap: PUBLIC_SOURCING.lines, verdict: VERDICT, marketplace: "US", at: new Date().toISOString() });
}
