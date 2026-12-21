import { NextResponse } from "next/server";
import { allow } from "@/lib/human";
import { MAX_KITS, newKit, type LaunchKit } from "@/lib/launch-kit";
import { getStore } from "@/lib/store";
import { trackServer } from "@/lib/track-server";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Launch kits (lib/launch-kit.ts), saved on the workspace. Nothing here touches Amazon or spends AI:
 *  { t, op: "save", kit: {...}, id? }       create, or replace the fields of kit `id`
 *  { t, op: "delete", id }
 *  { t, op: "link", id, account, sku, asin? } this kit is that live product (the seller confirmed the match)
 *  { t, op: "unlink", id }
 * The 90-day plan and the checklist are computed from the kit on the page (pure), so they never go stale.
 */
type Body = { t?: string; op?: string; id?: string; kit?: Record<string, unknown>; account?: string; sku?: string; asin?: string; step?: string; done?: boolean };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  if (!allow(`kit:${ws.id}`, 60, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of saves. Give it a minute." }, { status: 429 });
  const kits = (ws.launchKits ??= []);
  const find = () => kits.find((k) => k.id === String(b.id ?? ""));

  if (b.op === "save") {
    const made = newKit(b.kit ?? {});
    if (typeof made === "string") return NextResponse.json({ ok: false, error: made }, { status: 400 });
    const old = find();
    let kit: LaunchKit;
    if (old) { kit = { ...made, id: old.id, at: old.at, live: old.live, done: old.done }; kits[kits.indexOf(old)] = kit; }
    else {
      if (kits.length >= MAX_KITS) return NextResponse.json({ ok: false, error: `You have ${MAX_KITS} kits. Delete one you no longer need first.` }, { status: 400 });
      kit = made; kits.unshift(kit);
      trackServer(ws.id, "launch_kit_created", { market: kit.market, br: kit.hasBrandRegistry === true });
    }
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true, kit });
  }

  const kit = find();
  if (!kit) return NextResponse.json({ ok: false, error: "That kit isn't here any more." }, { status: 404 });

  if (b.op === "delete") {
    ws.launchKits = kits.filter((k) => k !== kit);
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true });
  }
  if (b.op === "link") {
    const account = ws.amazon?.accounts?.find((a) => a.id === b.account);
    const sku = String(b.sku ?? "").slice(0, 80);
    const product = account ? ws.amazon?.products?.[account.id]?.items.find((p) => p.sku === sku) : undefined;
    if (!account || !product) return NextResponse.json({ ok: false, error: "Rocco can't find that product in your connected account." }, { status: 400 });
    kit.live = { account: account.id, sku, asin: product.asin, at: new Date().toISOString() };
    await store.saveWorkspace(ws);
    trackServer(ws.id, "launch_kit_linked", {});
    return NextResponse.json({ ok: true, kit });
  }
  // Tick a 90-day plan step done (or undo the tick). Ids come from ninetyDayPlan; only the seller's own record.
  if (b.op === "done") {
    const step = String(b.step ?? "").slice(0, 40);
    if (!/^[a-z0-9-]{2,40}$/.test(step)) return NextResponse.json({ ok: false, error: "Unknown step." }, { status: 400 });
    const set = new Set(kit.done ?? []);
    if (b.done === false) set.delete(step); else set.add(step);
    kit.done = [...set].slice(0, 60);
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true, done: kit.done });
  }
  if (b.op === "unlink") {
    delete kit.live;
    await store.saveWorkspace(ws);
    return NextResponse.json({ ok: true, kit });
  }
  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
