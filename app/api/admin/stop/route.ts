import { NextResponse } from "next/server";
import { adminOk } from "@/lib/security";
import { getStore } from "@/lib/store";
import { createStop, liftStop, STOP_CACHE_MS } from "@/lib/amazon/stops";
import { stopDataDoeSchedules } from "@/lib/amazon/stop-apply";
import { trackServer } from "@/lib/track-server";

/**
 * Global stop (Amazon Agent Policy). Protected by CRON_SECRET (Authorization: Bearer … or ?key=).
 *   GET  /api/admin/stop                                   → every stop, active first
 *   POST /api/admin/stop { scope: "all" | "org" | "account", target?, reason, by }    → stop now
 *   POST /api/admin/stop { lift: "<stop id>", by }        → lift a stop
 * A stop applies to every server within STOP_CACHE_MS (30 s): reads and writes, cron pulls, autopilot, undo, all of it.
 * It also deletes Rocco's recurring DataDoe exports for the accounts in scope. Logged in amazon_stops + events.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!adminOk(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const store = getStore();
  if (!store) return NextResponse.json({ ok: false }, { status: 503 });
  const stops = await store.listStops();
  return NextResponse.json({ ok: true, active: stops.filter((s) => !s.liftedAt), past: stops.filter((s) => s.liftedAt) });
}

export async function POST(req: Request) {
  if (!adminOk(req)) return NextResponse.json({ ok: false }, { status: 401 });
  const store = getStore();
  if (!store) return NextResponse.json({ ok: false }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { scope?: string; target?: string; reason?: string; by?: string; lift?: string };
  const by = String(b.by ?? "admin").slice(0, 120);
  if (b.lift) {
    const s = await liftStop(store, String(b.lift), by);
    if (!s) return NextResponse.json({ ok: false, error: "No such stop." }, { status: 404 });
    trackServer(s.scope === "org" ? s.target : "admin", "amazon_stop_lifted", { scope: s.scope });
    return NextResponse.json({ ok: true, stop: s });
  }
  if (b.scope !== "all" && b.scope !== "org" && b.scope !== "account") return NextResponse.json({ ok: false, error: "scope must be all, org or account" }, { status: 400 });
  if (!b.reason?.trim()) return NextResponse.json({ ok: false, error: "reason required (e.g. 'Amazon asked us to stop, case 123')" }, { status: 400 });
  if (b.scope !== "all" && !/^[A-Za-z0-9-]{6,64}$/.test(String(b.target ?? ""))) return NextResponse.json({ ok: false, error: "target id required" }, { status: 400 });
  const stop = await createStop(store, { scope: b.scope, target: b.target, reason: b.reason, by });
  trackServer(b.scope === "org" ? String(b.target) : "admin", "amazon_stop", { scope: b.scope });
  const schedules = await stopDataDoeSchedules(store, stop).catch((e) => ({ deleted: 0, failed: 0, error: String(e).slice(0, 200) }));
  return NextResponse.json({ ok: true, stop, appliesWithinSeconds: STOP_CACHE_MS / 1000, schedules, note: "DataDoe's own nightly fetch keeps running until they offer a pause API (docs/DATADOE-AGENT-POLICY-EMAIL.md)." });
}
