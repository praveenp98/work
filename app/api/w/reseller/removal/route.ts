import { asPerson } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { checkRemoval, DISPOSITIONS, removalId, type Disposition, type ReturnAddress } from "@/lib/reseller";
import { createRemoval } from "@/lib/reseller-amazon";
import { LIMIT_MSG, spend } from "@/lib/security";
import { approvedBy } from "@/lib/team";
import { logChange, resellerCtx } from "../ctx";

/**
 * Removal order for aged units, only after the seller confirms: { t, account, sku, qty, disposition, confirm: true }.
 * "return" ships to the team's ship-from address (the restock one). DataDoe dry run → AMAZON_FBA_REMOVAL_ORDERS_ADD →
 * logged. NOT undoable once Amazon starts it (it can be cancelled in Seller Central only while it's still pending).
 */
export const maxDuration = 90;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { t?: string; account?: string; sku?: string; qty?: number; disposition?: string; confirm?: boolean };
  const c = await resellerCtx(b, "aged");
  if (c instanceof NextResponse) return c;
  const { store, ws, account } = c;
  const sku = String(b.sku ?? "");
  const row = ws.reseller?.stock?.[account.id]?.rows.find((s) => s.sku === sku);
  if (!row) return NextResponse.json({ ok: false, error: "I can't find that SKU in your FBA stock." }, { status: 404 });
  const from = ws.shipFrom?.[account.id];
  const address: ReturnAddress | undefined = from && from.stateOrProvinceCode ? { name: from.name, addressLine1: from.addressLine1, addressLine2: from.addressLine2, city: from.city, stateOrRegion: from.stateOrProvinceCode, postalCode: from.postalCode, countryCode: from.countryCode, phone: from.phoneNumber } : undefined;
  const qty = Number(b.qty);
  const bad = checkRemoval({ confirmed: b.confirm, qty, avail: row.avail, disposition: b.disposition, hasAddress: !!address });
  if (bad) return NextResponse.json({ ok: false, error: bad }, { status: 400 });
  const disposition = b.disposition as Disposition;
  const dup = (await store.listActions(ws.id, { limit: 200 })).find((a) => a.proposal.kind === "removal" && a.proposal.target === sku && Date.now() - new Date(a.appliedAt).getTime() < 86_400_000);
  if (dup) return NextResponse.json({ ok: false, error: `There's already a removal order for ${sku} from today. Check it in Seller Central before making another.` }, { status: 409 });
  if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });

  const id = removalId();
  const out = await asPerson(store, ws, () => createRemoval(account.id, { id, sku, qty, disposition, address: disposition === "return" ? address : undefined }, `rocco:${ws.id}:removal:${sku}:${qty}:${disposition}:${new Date().toISOString().slice(0, 10)}`));
  if (!out.ok) return NextResponse.json({ ok: false, error: out.error });
  const a = await logChange(store, ws, account, {
    code: `R-${sku}`.slice(0, 40), kind: "removal", target: sku, proposed: qty, reason: `${DISPOSITIONS[disposition].split(" (")[0].toLowerCase()}, order ${id}`,
    undo: `Not undoable once Amazon starts it. While it's still pending: Seller Central → Inventory → Manage Inventory → Removal orders → order ${id} → Cancel.`,
  }, `Rocco · removal order ${id}${await approvedBy(ws)}`);
  return NextResponse.json({ ok: true, id: a.id, orderId: id, pending: !!out.pending });
}
