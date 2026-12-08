import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { setPaused } from "@/lib/controls";
import { permit, whoIsActing } from "@/lib/roles";
import { displayName } from "@/lib/team";
import { trackServer } from "@/lib/track-server";

/**
 * Pause or resume one client account: while paused, Rocco makes no change in it (lib/amazon/gateway.ts refuses every
 * write, rules included). Owner and approvers only; logged with who and when.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; accountId?: string; paused?: boolean };
  const store = getStore();
  const ws = store && typeof b.t === "string" ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws || typeof b.accountId !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  const no = await permit(ws, "approve");
  if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 });
  const me = await whoIsActing(ws);
  const by = me.email ? displayName(ws, me.email) : "the team's private link";
  if (!setPaused(ws, b.accountId, b.paused !== false, by)) return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
  await store.saveWorkspace(ws);
  trackServer(ws.id, b.paused !== false ? "account_paused" : "account_resumed", {});
  return NextResponse.json({ ok: true, paused: b.paused !== false });
}
