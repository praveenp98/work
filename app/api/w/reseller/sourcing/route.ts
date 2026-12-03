import { NextResponse } from "next/server";
import { parseSourcing, SOURCING_CAP, VERDICT } from "@/lib/reseller";
import { sourcingCheck } from "@/lib/reseller-amazon";
import { LIMIT_MSG, spend } from "@/lib/security";
import { resellerCtx } from "../ctx";

/**
 * Sourcing ROI check: { t, account, text } (pasted lines or a CSV: ASIN, buy cost, prep, inbound shipping per unit).
 * ≤ 50 ASINs, 10 checks a day per team. Official APIs only (through DataDoe): Amazon's competitive summary for the
 * Buy Box price and Amazon's fee estimate at that price. No scraping, no Keepa, no sales rank (none of these APIs give it).
 */
export const maxDuration = 180;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; text?: string };
  const c = await resellerCtx(b, "sourcing");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const p = parseSourcing(String(b.text ?? "").slice(0, 20_000));
  if (!p.items.length) return NextResponse.json({ ok: false, error: p.errors[0] ?? "Paste one ASIN and its buy cost per line.", errors: p.errors }, { status: 400 });
  if (!(await spend(store, ws, "sourcing", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.sourcing }, { status: 429 });
  const r = await sourcingCheck(account.id, account.country, p.items);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error });
  return NextResponse.json({ ok: true, results: r.results, errors: p.errors, dropped: p.dropped, cap: SOURCING_CAP, verdict: VERDICT, marketplace: account.country, at: new Date().toISOString() });
}
