"use client";
import { useState } from "react";
import { USD, type Currency } from "@/lib/currency";
import type { ResellerView } from "@/lib/reseller-amazon";
import { IMPORT_TEMPLATE, matchImport, parseImport, type ImportMatch, type ImportRow, type MaxMode, type RuleRow } from "@/lib/reseller-bulk";
import { Waiting } from "@/components/Waiting";

type Row = ResellerView["table"][number];
const post = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

/**
 * Min/max for every SKU at once (lib/reseller-bulk.ts): by rule (min = buy cost + Amazon fees + X% ROI, max = min × Y
 * or today's price × Y) or from a CSV (Rocco's template or a sourcing/repricer export). Both preview first; nothing is
 * saved until the seller taps Save. Saving only sets the fields shown and keeps the rest (merge).
 */
export function ResellerBulk({ token, account, rows, cur = USD, onSaved }: { token: string; account: string; rows: Row[]; cur?: Currency; onSaved: (v: Partial<ResellerView>) => void }) {
  const [tab, setTab] = useState<"rule" | "csv" | null>(null);
  return (
    <div className="rs-bulk">
      <div className="rs-bulk-tabs">
        <button className={`btn small ghost${tab === "rule" ? " on" : ""}`} aria-expanded={tab === "rule"} onClick={() => setTab(tab === "rule" ? null : "rule")}>Set min / max by rule</button>
        <button className={`btn small ghost${tab === "csv" ? " on" : ""}`} aria-expanded={tab === "csv"} onClick={() => setTab(tab === "csv" ? null : "csv")}>Import costs / min / max (CSV)</button>
      </div>
      {tab === "rule" && <ByRule token={token} account={account} cur={cur} onSaved={onSaved} />}
      {tab === "csv" && <ByCsv token={token} account={account} rows={rows} cur={cur} onSaved={onSaved} />}
    </div>
  );
}

function ByRule({ token, account, cur, onSaved }: { token: string; account: string; cur: Currency; onSaved: (v: Partial<ResellerView>) => void }) {
  const $ = (n?: number) => (n == null ? "–" : `${cur.symbol}${n.toFixed(2)}`);
  const [roi, setRoi] = useState("20");
  const [mode, setMode] = useState<MaxMode>("min");
  const [y, setY] = useState("1.5");
  const [busy, setBusy] = useState<"preview" | "save" | null>(null);
  const [res, setRes] = useState<{ rows: RuleRow[]; more: number; noCost: number } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function preview() {
    setBusy("preview"); setMsg(null); setRes(null);
    const d = await post("/api/w/reseller/rules/preview", { t: token, account, roiPct: Number(roi), maxMode: mode, y: mode === "none" ? undefined : Number(y) });
    setBusy(null);
    if (d.ok) setRes(d); else setMsg({ ok: false, text: d.error ?? "Try again." });
  }
  const good = res?.rows.filter((r) => r.min != null) ?? [];
  async function save() {
    if (!good.length) return;
    setBusy("save"); setMsg(null);
    const rules = Object.fromEntries(good.map((r) => [r.sku, { min: r.min, ...(r.max != null ? { max: r.max } : {}) }]));
    const d = await post("/api/w/reseller/rules", { t: token, account, rules, merge: true });
    setBusy(null);
    if (d.ok) { setMsg({ ok: true, text: `Saved min${mode === "none" ? "" : " and max"} for ${good.length} SKU${good.length === 1 ? "" : "s"}.` }); setRes(null); onSaved(d); } else setMsg({ ok: false, text: d.error ?? "Try again." });
  }
  return (
    <div className="rs-rule">
      <p className="fine"><b>Minimum = buy cost + Amazon&apos;s fees + your ROI.</b> Amazon&apos;s own fee estimate (referral + FBA) for each SKU with a known cost. Preview first; nothing is saved until you tap Save.</p>
      <div className="rs-rule-f">
        <label>ROI on cost <span className="ps-cost"><input inputMode="decimal" value={roi} onChange={(e) => setRoi(e.target.value.replace(/[^\d.]/g, ""))} aria-label="ROI percent" />%</span></label>
        <label>Maximum
          <select value={mode} onChange={(e) => setMode(e.target.value as MaxMode)}>
            <option value="min">min × Y</option>
            <option value="price">today&apos;s price × Y</option>
            <option value="none">don&apos;t set</option>
          </select>
        </label>
        {mode !== "none" && <label>Y <span className="ps-cost"><input inputMode="decimal" value={y} onChange={(e) => setY(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Max multiplier" />×</span></label>}
        <button className="btn small" disabled={!!busy || roi === ""} onClick={preview}>{busy === "preview" ? "Previewing…" : "Preview"}</button>
      </div>
      {/* app/api/w/reseller/rules/preview: one Amazon fees read for every SKU with a cost (polled every 3 s). */}
      <Waiting active={busy === "preview"} title="Working out your minimum prices" total={12} steps={[
        { at: 0, text: "Asking Amazon for the referral and FBA fee on each SKU with a cost" },
        { at: 9, text: "Adding your buy cost and ROI to get each min and max" },
      ]} />
      {res && (
        <>
          <div className="ps-tw">
            <table className="ps-t">
              <thead><tr><th>Product</th><th>Cost</th><th>Price now</th><th>Min now → new</th><th>Max now → new</th></tr></thead>
              <tbody>
                {res.rows.map((r) => (
                  <tr key={r.sku} className={r.min != null ? "on" : ""}>
                    <td className="ps-name"><b>{r.name}</b><small>{r.sku}</small></td>
                    <td>{$(r.cost)}</td><td>{$(r.price)}</td>
                    {r.min != null ? <><td>{$(r.oldMin)} → <b>{$(r.min)}</b>{r.price && r.min > r.price ? <span className="ps-est">above today&apos;s price</span> : null}</td><td>{mode === "none" ? $(r.oldMax) : <>{$(r.oldMax)} → <b>{$(r.max)}</b></>}</td></> : <td colSpan={2} className="fine">Skipped: {r.skip}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(res.more > 0 || res.noCost > 0) && <p className="fine">{res.more ? `${res.more} more SKUs with a cost: preview again after saving these. ` : ""}{res.noCost ? `${res.noCost} SKU${res.noCost === 1 ? " has" : "s have"} no buy cost yet (left as they are).` : ""}</p>}
          <div className="ps-save"><button className="btn small" disabled={!!busy || !good.length} onClick={save}>{busy === "save" ? "Saving…" : `Save ${good.length} SKU${good.length === 1 ? "" : "s"}`}</button><button className="linkbtn" onClick={() => setRes(null)}>Cancel</button></div>
        </>
      )}
      {msg && <p className={msg.ok ? "rs-ok" : "err"} role="status">{msg.text}</p>}
    </div>
  );
}

function ByCsv({ token, account, rows, cur, onSaved }: { token: string; account: string; rows: Row[]; cur: Currency; onSaved: (v: Partial<ResellerView>) => void }) {
  const $ = (n?: number) => (n == null ? "–" : `${cur.symbol}${n.toFixed(2)}`);
  const [res, setRes] = useState<{ matched: ImportMatch[]; unmatched: ImportRow[]; errors: string[]; fields: string[]; name: string } | null>(null);
  const [cogs, setCogs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function file(f?: File | null) {
    setMsg(null); setRes(null);
    if (!f) return;
    if (f.size > 2_000_000) return setMsg({ ok: false, text: "That file is too big. Keep it under 2 MB." });
    const p = parseImport((await f.text()).slice(0, 2_000_000));
    const m = matchImport(p.rows, rows);
    setRes({ ...m, errors: p.errors, fields: p.fields, name: f.name });
  }
  function template() {
    const url = URL.createObjectURL(new Blob([IMPORT_TEMPLATE], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "rocco-reseller-template.csv" });
    a.click();
    URL.revokeObjectURL(url);
  }
  async function save() {
    if (!res?.matched.length) return;
    setBusy(true); setMsg(null);
    const rules = Object.fromEntries(res.matched.map((m) => [m.sku, { ...(m.cost != null ? { cost: m.cost } : {}), ...(m.min != null ? { min: m.min } : {}), ...(m.max != null ? { max: m.max } : {}) }]));
    const d = await post("/api/w/reseller/rules", { t: token, account, rules, merge: true });
    let extra = "";
    if (d.ok && cogs) {
      const items = res.matched.filter((m) => m.cost != null).map((m) => ({ sku: m.sku, cost: m.cost }));
      if (items.length) { const c = await post("/api/w/products", { t: token, account, op: "cogs", items }); extra = c.ok ? ` Costs sent to profit per product (${c.saved}).` : ` Profit costs didn't save: ${c.error ?? "try again"}.`; }
    }
    setBusy(false);
    if (d.ok) { setMsg({ ok: true, text: `Saved ${res.matched.length} SKU${res.matched.length === 1 ? "" : "s"}.${extra}` }); setRes(null); onSaved(d); } else setMsg({ ok: false, text: d.error ?? "Try again." });
  }
  const hasCost = !!res?.matched.some((m) => m.cost != null);
  return (
    <div className="rs-rule">
      <p className="fine"><b>Columns Rocco reads</b> (any order, any case): <code>sku</code> or <code>asin</code>, and any of <code>cost</code>, <code>min</code>, <code>max</code>. Also understood: Seller SKU, Buy Cost, Unit Cost, COGS, Min Price, Minimum Price, Max Price, Maximum Price (most sourcing and repricer exports). An ASIN sold under several SKUs updates all of them. <button className="linkbtn" onClick={template}>Download the template</button></p>
      <label className="btn small ghost rs-file">Choose CSV file<input type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" onChange={(e) => file(e.target.files?.[0])} hidden /></label>
      {res && (
        <>
          <p className="fine"><b>{res.name}</b>: {res.matched.length} SKU{res.matched.length === 1 ? "" : "s"} matched{res.unmatched.length ? `, ${res.unmatched.length} row${res.unmatched.length === 1 ? "" : "s"} matched nothing in this account` : ""}. Columns found: {res.fields.join(", ") || "none"}.</p>
          {res.errors.length > 0 && <p className="err">{res.errors.slice(0, 5).join(" ")}</p>}
          {res.matched.length > 0 && (
            <div className="ps-tw">
              <table className="ps-t">
                <thead><tr><th>Product</th><th>Matched by</th><th>Cost</th><th>Min</th><th>Max</th></tr></thead>
                <tbody>{res.matched.slice(0, 200).map((m) => <tr key={m.sku} className="on"><td className="ps-name"><b>{m.name}</b><small>{m.sku}</small></td><td>{m.by.toUpperCase()}</td><td>{$(m.cost)}</td><td>{$(m.min)}</td><td>{$(m.max)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          {res.unmatched.length > 0 && <details className="fine"><summary>Not matched ({res.unmatched.length})</summary><p>{res.unmatched.slice(0, 50).map((u) => u.sku ?? u.asin).join(", ")}{res.unmatched.length > 50 ? "…" : ""}</p></details>}
          {hasCost && <label className="rs-ok-box"><input type="checkbox" checked={cogs} onChange={(e) => setCogs(e.target.checked)} /> Also use these costs in profit per product (sent to DataDoe as your product cost, effective 180 days back)</label>}
          <div className="ps-save"><button className="btn small" disabled={busy || !res.matched.length} onClick={save}>{busy ? "Saving…" : `Save ${res.matched.length} SKU${res.matched.length === 1 ? "" : "s"}`}</button><button className="linkbtn" onClick={() => setRes(null)}>Cancel</button></div>
        </>
      )}
      {msg && <p className={msg.ok ? "rs-ok" : "err"} role="status">{msg.text}</p>}
    </div>
  );
}
