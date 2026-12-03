"use client";
import { useEffect, useState } from "react";
import { USD, type Currency } from "@/lib/currency";
import type { ResellerView } from "@/lib/reseller-amazon";
import { ResellerBulk } from "./ResellerBulk";

type Row = ResellerView["table"][number];
type Edit = { min: string; max: string; cost: string };
const s = (n?: number) => (n == null ? "" : String(n));

/**
 * The seller's own price floor and ceiling per SKU (and cost, when the profit table doesn't have it). Rocco's Buy Box
 * match and aged price drops never go below min or above max, and never run without a min.
 * Also here: "I use a repricer" (the Buy Box card goes read-only, lib/repricer.ts), min/max by rule and CSV import
 * (components/dash/ResellerBulk.tsx).
 */
export function ResellerPrices({ token, account, rows, cur = USD, repricer = false, onSaved }: { token: string; account: string; rows: Row[]; cur?: Currency; repricer?: boolean; onSaved: (v: Partial<ResellerView>) => void }) {
  const fromRows = (rs: Row[]) => Object.fromEntries(rs.map((r) => [r.sku, { min: s(r.min), max: s(r.max), cost: s(r.cost) }]));
  const [ed, setEd] = useState<Record<string, Edit>>(() => fromRows(rows));
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [rp, setRp] = useState(repricer);
  // Saved elsewhere (by rule, CSV import): show the new values unless the seller is mid-edit.
  useEffect(() => { if (!dirty.size) setEd(fromRows(rows)); }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  async function toggle(on: boolean) {
    setRp(on); setMsg(null);
    const d = await fetch("/api/w/reseller/rules", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, repricer: on }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
    if (d.ok) { setMsg({ ok: true, text: on ? "Got it: the Buy Box card is read-only. I'll show why you're losing, your repricer sets the price." : "One-tap matches are back on (inside your min/max)." }); onSaved(d); } else { setRp(!on); setMsg({ ok: false, text: d.error ?? "Try again." }); }
  }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");
  const set = (sku: string, k: keyof Edit, v: string) => { setEd((e) => ({ ...e, [sku]: { ...e[sku], [k]: v.replace(/[^\d.]/g, "") } })); setDirty((d) => new Set(d).add(sku)); };
  const shown = rows.filter((r) => !q || `${r.sku} ${r.name} ${r.asin}`.toLowerCase().includes(q.toLowerCase()));

  async function save() {
    setBusy(true); setMsg(null);
    const rules = Object.fromEntries([...dirty].map((sku) => [sku, ed[sku]]));
    const d = await fetch("/api/w/reseller/rules", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, rules }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
    setBusy(false);
    if (d.ok) { setDirty(new Set()); setMsg({ ok: true, text: "Saved. Rocco stays inside these prices." }); onSaved(d); } else setMsg({ ok: false, text: d.error ?? "Try again." });
  }

  if (!rows.length) return <p className="fine">Your FBA stock hasn&apos;t loaded yet, so there are no SKUs to set prices for.</p>;
  return (
    <div className="rs-prices">
      <label className="rs-ok-box rs-rp"><input type="checkbox" checked={rp} onChange={(e) => toggle(e.target.checked)} /> <span><b>I use a repricer</b> (Amazon&apos;s Automate Pricing or another tool). It would overwrite Rocco&apos;s price within minutes, so the Buy Box card turns read-only and shows why you&apos;re losing instead.</span></label>
      <ResellerBulk token={token} account={account} rows={rows} cur={cur} onSaved={onSaved} />
      <p className="fine"><b>Your limits per SKU ({cur.code}).</b> Rocco never prices below your minimum or above your maximum. No minimum = no one-tap price changes for that SKU (with a cost, the Buy Box job offers your break-even: cost + Amazon&apos;s fees).</p>
      {rows.length > 12 && <input className="rs-q" placeholder="Find a SKU or product" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a SKU" />}
      <div className="ps-tw">
        <table className="ps-t">
          <thead><tr><th>Product</th><th>Price now</th><th>Cost / unit</th><th>Min</th><th>Max</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.sku} className={dirty.has(r.sku) ? "on" : ""}>
                <td className="ps-name"><b>{r.name}</b><small>{r.sku}</small></td>
                <td>{r.price != null ? `${cur.symbol}${r.price.toFixed(2)}` : "–"}</td>
                {(["cost", "min", "max"] as const).map((k) => (
                  <td key={k}><span className="ps-cost">{cur.symbol.trim()}<input inputMode="decimal" value={ed[r.sku]?.[k] ?? ""} onChange={(e) => set(r.sku, k, e.target.value)} aria-label={`${k} for ${r.sku}`} /></span></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ps-save">
        <button className="btn small" disabled={busy || !dirty.size} onClick={save}>{busy ? "Saving…" : dirty.size ? `Save ${dirty.size} SKU${dirty.size === 1 ? "" : "s"}` : "Save"}</button>
        {msg && <span className={msg.ok ? "rs-ok" : "err"} role="status">{msg.text}</span>}
      </div>
    </div>
  );
}
