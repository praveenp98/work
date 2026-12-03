import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasAccess } from "@/lib/access";
import { auditOf } from "@/lib/free-audit";
import { datadoeOn } from "@/lib/datadoe";
import type { Proposal } from "@/lib/rules/types";
import { getStore } from "@/lib/store";
import type { Action, Store, Workspace } from "@/lib/store/types";
import { can, tierOf, type Feature } from "@/lib/tier";
import { loadWorkspace } from "@/lib/workspace";

type Account = NonNullable<Workspace["amazon"]>["accounts"][number];
/** audit = a free read-only audit started from /reseller (only routes that pass { audit: true } let it in: reads, never writes). */
export type Ctx = { store: Store; ws: Workspace; account: Account; audit: boolean };

/**
 * Shared gate for every reseller route: a real team, paid or trial (free audits and lapsed teams are refused: reads
 * cost DataDoe tokens and writes change Amazon), the feature on this tier, DataDoe on, and a connected account.
 */
export async function resellerCtx(b: { t?: string; account?: string }, feature: Feature, o: { audit?: boolean } = {}): Promise<Ctx | NextResponse> {
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  const audit = !hasAccess(ws) && !!o.audit && !!auditOf(ws)?.active && tierOf(ws) === "reseller";
  if (!hasAccess(ws) && !audit) return NextResponse.json({ ok: false, error: "Hire Rocco to use this." }, { status: 402 });
  if (!can(ws, feature)) return NextResponse.json({ ok: false, error: "This isn't in your plan." }, { status: 403 });
  if (!datadoeOn()) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account) ?? ws.amazon?.accounts?.[0];
  if (!account) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  return { store, ws, account, audit };
}

/** Log a reseller write in the change log (same table as every other change, so Undo and the log page see it). */
export async function logChange(store: Store, ws: Workspace, account: Account, p: Omit<Proposal, "campaign" | "adGroup" | "valueMonthly"> & { valueMonthly?: number }, note: string): Promise<Action> {
  const now = Date.now();
  const a: Action = {
    id: randomUUID(), workspaceId: ws.id, brand: account.name, runId: "reseller", code: p.code,
    proposal: { campaign: "", adGroup: "", valueMonthly: 0, ...p },
    appliedAt: new Date(now).toISOString(), followUpAt: new Date(now + 7 * 86_400_000).toISOString(), status: "applied", note,
  };
  await store.addActions([a]);
  return a;
}
