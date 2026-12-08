import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { permit } from "@/lib/roles";
import { allow } from "@/lib/human";
import { loadExtra, type ExtraKind } from "@/lib/extra-data";
import { withAmazon } from "@/lib/amazon/guard";

/**
 * Check account health, vendor data or brand defense now (DataDoe exports, read-only, 2 DataDoe tokens each).
 * Anyone on the team who can view; at most 3 fresh checks per account and page an hour.
 */
export const maxDuration = 300;
const KINDS: ExtraKind[] = ["health", "vendor", "defense"];

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; accountId?: string; kind?: string; force?: boolean };
  const store = getStore();
  const ws = store && typeof b.t === "string" ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws || typeof b.accountId !== "string" || !KINDS.includes(b.kind as ExtraKind)) return NextResponse.json({ ok: false }, { status: 400 });
  const no = await permit(ws, "view");
  if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 });
  if (!ws.amazon?.accounts?.some((a) => a.id === b.accountId)) return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
  if (b.force && !allow(`extra:${ws.id}:${b.accountId}:${b.kind}`, 3, 3_600_000)) return NextResponse.json({ ok: false, error: "Checked a few times this hour already. Try again later." }, { status: 429 });
  const r = await withAmazon(store, ws, { by: "system", why: "read" }, () => loadExtra(store, ws, b.accountId!, b.kind as ExtraKind, { force: !!b.force }));
  if (!r || ("error" in r && !("at" in r))) return NextResponse.json({ ok: false, error: (r as { error?: string })?.error ?? "Try again." }, { status: 400 });
  return NextResponse.json({ ok: true, entry: r });
}
