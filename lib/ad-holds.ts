import type { Proposal } from "./rules/types";
import type { Workspace } from "./store/types";
import type { AccountMode } from "./modes";
import { isRaise } from "./strategy";

/**
 * Changes that add ad spend, held back when the product can't use it (lib/strategy.ts holds for the client's strategy):
 *  - stock: every product in the ad group runs out within `stockDays` (default 14) at the last 30 days' pace
 *  - reseller mode: we hold the Buy Box less than half the time on a product in the ad group (or haven't checked):
 *    ads only sell for whoever has the Buy Box, so the spend would mostly help a rival
 * Cuts, negatives and pauses always go ahead. Ad groups Rocco can't map to products are left alone.
 * Data: ws.amazon.adGroups (ad group → ASINs, lib/term-products.ts), ws.reseller.stock / buybox (lib/reseller.ts).
 */
export const STOCK_DAYS = 14;
export const BUYBOX_MIN_SHARE = 50;

export interface Held { p: Proposal; why: string }

export function respectStockAndBox(ws: Pick<Workspace, "amazon" | "reseller">, accountId: string | undefined, ps: Proposal[], o: { mode?: AccountMode; stockDays?: number } = {}): { kept: Proposal[]; held: Held[] } {
  const map = accountId ? ws.amazon?.adGroups?.[accountId]?.map : undefined;
  if (!accountId || !map) return { kept: ps, held: [] };
  const days = o.stockDays && o.stockDays > 0 ? o.stockDays : STOCK_DAYS;
  const stock = new Map<string, { avail: number; t30: number; inbound: number }>();
  for (const r of ws.reseller?.stock?.[accountId]?.rows ?? []) { const e = stock.get(r.asin) ?? { avail: 0, t30: 0, inbound: 0 }; stock.set(r.asin, { avail: e.avail + r.avail, t30: e.t30 + r.t30, inbound: e.inbound + r.inbound }); }
  const box = new Map((ws.reseller?.buybox?.[accountId]?.items ?? []).map((i) => [i.asin, i]));
  const kept: Proposal[] = [], held: Held[] = [];
  for (const p of ps) {
    const asins = p.ids?.adGroupId ? map[p.ids.adGroupId] : undefined;
    if (!isRaise(p) || !asins?.length) { kept.push(p); continue; }
    const left = asins.map((a) => { const s = stock.get(a); return s && s.t30 > 0 ? Math.floor(s.avail / (s.t30 / 30)) : null; });
    if (left.every((d) => d !== null && d < days)) {
      held.push({ p, why: `the product runs out in ${Math.max(...(left as number[]))} days at this pace: more ads now would sell out sooner (warning set at ${days} days)` });
      continue;
    }
    if (o.mode === "reseller") {
      const weak = asins.map((a) => ({ a, i: box.get(a) })).find(({ i }) => !i || i.state === "unknown" || i.state === "lost" || i.state === "none" || i.ours < BUYBOX_MIN_SHARE);
      if (weak) {
        held.push({ p, why: weak.i && weak.i.state !== "unknown" ? `you hold the Buy Box on ${weak.a} only ${Math.round(weak.i.ours)}% of the time: ads mostly sell for whoever has it` : `the Buy Box on ${weak.a} hasn't been checked yet: Rocco only adds ad spend where you hold it most of the time` });
        continue;
      }
    }
    kept.push(p);
  }
  return { kept, held };
}
