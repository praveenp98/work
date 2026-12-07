import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { isMode } from "@/lib/modes";
import { permit, whoIsActing } from "@/lib/roles";
import { displayName } from "@/lib/team";

/**
 * Two settings share this route:
 *  - mode "claude" | "reports": how this team feeds Rocco (Claude + Amazon's connectors, or report emails).
 *  - accountMode "brand" | "reseller" | "agency" | "vendor" (lib/modes.ts): the one onboarding question. With accountId
 *    it overrides one account; accountMode null clears that override. Owner and approvers only; logged.
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; mode?: string; accountMode?: string | null; accountId?: string };
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });

  if (b.accountMode !== undefined) {
    const no = await permit(ws, "approve");
    if (no) return NextResponse.json({ ok: false, error: no }, { status: 403 });
    if (b.accountMode !== null && !isMode(b.accountMode)) return NextResponse.json({ ok: false }, { status: 400 });
    const me = await whoIsActing(ws);
    const by = me.email ? displayName(ws, me.email) : "the team's private link";
    const at = new Date().toISOString();
    if (b.accountId) {
      const a = ws.amazon?.accounts?.find((x) => x.id === b.accountId);
      if (!a) return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
      if (b.accountMode === null) delete a.mode; else a.mode = b.accountMode;
      ws.controlLog = [...(ws.controlLog ?? []), { at, by, what: b.accountMode ? `set ${a.name} to ${b.accountMode} mode` : `${a.name} follows the team's mode again`, accountId: a.id, account: a.name }].slice(-500);
    } else {
      if (!b.accountMode) return NextResponse.json({ ok: false }, { status: 400 });
      ws.accountMode = b.accountMode;
      ws.accountModeSetAt = at;
      ws.controlLog = [...(ws.controlLog ?? []), { at, by, what: `set the team to ${b.accountMode} mode` }].slice(-500);
    }
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true, accountMode: ws.accountMode });
  }

  if (b.mode !== "claude" && b.mode !== "reports") return NextResponse.json({ ok: false }, { status: 400 });
  ws.mode = b.mode;
  await store.saveWorkspace(ws);
  return NextResponse.json({ ok: true, mode: ws.mode });
}
