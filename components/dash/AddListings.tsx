"use client";

import { useState } from "react";

/**
 * More listings on the calendar than the plan's 3 (lib/tier.ts LISTINGS): $2 per listing per month, paid as its own
 * monthly subscription with the exact quantity (lib/payments.ts extraListingsUrl). `base` is that checkout link for 1.
 */
export function AddListings({ base, planned, extra, centsEach }: { base: string | null; planned: number; extra: number; centsEach: number }) {
  const [n, setN] = useState(5);
  const each = centsEach / 100;
  const link = base ? base.replace(/([?&])quantity=\d+/, `$1quantity=${n}`).replace(/([?&])metadata_qty=\d+/, `$1metadata_qty=${n}`) : null;
  return (
    <div className="lc-add">
      <p><b>Rocco plans {planned} listing{planned === 1 ? "" : "s"} a month</b>{extra ? ` (3 in your plan + ${extra} extra)` : " (in your plan)"}, your best sellers first. Need more? Each extra listing is ${each.toFixed(0)} a month.</p>
      {link ? (
        <div className="lc-add-row">
          <label>Add <input type="number" min={1} max={500} value={n} onChange={(e) => setN(Math.max(1, Math.min(500, Math.floor(Number(e.target.value) || 1))))} /> listings</label>
          <a className="btn small" href={link}>Add {n} for ${(n * each).toFixed(0)}/month</a>
        </div>
      ) : <p className="fine">Extra listings open very soon. Email human@rocco.works and Rocco adds them by hand meanwhile.</p>}
      <p className="fine">Billed monthly next to your plan. Cancel the extras any time; your 3 stay.</p>
    </div>
  );
}
