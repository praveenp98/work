import { refusal } from "@/lib/plan-gate";
import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { datadoeOn } from "@/lib/datadoe";
import { keywordWatchNow } from "@/lib/datadoe-sync";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";

/**
 * "Check my keywords now": Keyword watch for one connected account right away (two read-only DataDoe exports).
 * A check that worked is reused for 30 minutes. Changes nothing in Amazon.
 */
export const maxDuration = 300;
const REUSE_MS = 30 * 60_000;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws || !datadoeOn() || !ws.amazon?.accounts?.length) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  if (!hasAccess(ws)) return NextResponse.json({ ok: false, error: "Keyword watch comes with Hire Rocco." }, { status: 402 });
  { const no = refusal(ws, "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); } // Rocco Logs / Reseller
  const account = ws.amazon.accounts.find((a) => a.id === b.account) ?? ws.amazon.accounts[0];
  const last = ws.amazon.keywordWatch?.[account.id];
  if (last && Date.now() - Date.parse(last.at) < REUSE_MS && last.view.rows.length) return NextResponse.json({ ok: true, reused: true, ...last });
  if (!(await spend(store, ws, "sync"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.sync }, { status: 429 });
  const r = await keywordWatchNow(store, ws.id, account.id);
  return NextResponse.json({ ok: true, at: r.at, view: r.view, errors: r.errors });
}
