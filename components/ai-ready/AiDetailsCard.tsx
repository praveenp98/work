"use client";
import "@/app/ai-ready.css";
import { useState } from "react";
import { AI_READY_DAYS as DETAILS_DAYS } from "@/lib/ai-ready";
import type { DetailRow, DetailsCheck } from "@/lib/ai-details"; // types only: lib/ai-details pulls in server code
import { Waiting } from "@/components/Waiting";

/**
 * AI shopping page: product details AI reads (lib/ai-details-account.ts → /api/w/ai-check ops details / fill /
 * undo_detail). Shows which catalog fields are empty on Amazon, with Rocco's suggestion only when the listing says it
 * (the quote shows where). The seller ticks, edits, then puts them live; each field has its own Undo.
 */
type Product = { sku: string; asin: string; title: string };
type Draft = Record<string, { on: boolean; v: string }>;

// A list value is kept as Amazon's code; the dropdown shows Amazon's display name. Typed text is matched either way server-side.
const code = (r: DetailRow, v: string) => { const low = v.toLowerCase(); const i = (r.options ?? []).findIndex((x, j) => x.toLowerCase() === low || r.labels?.[j]?.toLowerCase() === low); return i >= 0 ? r.options![i] : v; };
const startDraft = (rows: DetailRow[]): Draft => Object.fromEntries(rows.filter((r) => !r.current.length).map((r) => [r.name, { on: !!r.suggest?.length, v: (r.suggest ?? []).map((x) => (r.strict ? code(r, x) : x)).join(r.multi ? ", " : "") }]));
const shown = (r: DetailRow, v: string) => { const i = (r.options ?? []).indexOf(v); return i >= 0 && r.labels?.[i] ? r.labels[i] : v; };

export function AiDetailsCard({ token, account, products, initial, canWrite, upgrade }: { token: string; account: string; products: Product[]; initial: DetailsCheck[]; canWrite: boolean; upgrade?: string }) {
  const [saved, setSaved] = useState<Record<string, DetailsCheck>>(() => Object.fromEntries(initial.map((r) => [r.asin, r])));
  const [sku, setSku] = useState(products[0]?.sku ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ text: string; off?: boolean } | null>(null);
  const p = products.find((x) => x.sku === sku);
  const r = p ? saved[p.asin] : undefined;
  const [draft, setDraft] = useState<Draft>(() => (r ? startDraft(r.rows) : {}));
  const [pub, setPub] = useState<{ busy?: boolean; err?: string; warn?: string[]; done?: { id: string; attribute?: string; after: string | string[] }[] }>({});
  const [undoing, setUndoing] = useState<string>("");
  const api = (body: object) => fetch("/api/w/ai-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, ...body }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

  function pick(next: string) {
    setSku(next); setErr(null); setPub({});
    const q = products.find((x) => x.sku === next);
    const s = q ? saved[q.asin] : undefined;
    setDraft(s ? startDraft(s.rows) : {});
  }
  async function check() {
    if (!p) return;
    setBusy(true); setErr(null); setPub({});
    const d = await api({ op: "details", sku: p.sku });
    setBusy(false);
    if (!d.ok) { setErr({ text: d.error ?? "Try again.", off: d.off }); return; }
    setSaved((s) => ({ ...s, [d.result.asin]: d.result }));
    setDraft(startDraft(d.result.rows));
  }
  const split = (row: DetailRow, v: string) => (row.multi ? v.split(",") : [v]).map((x) => x.trim()).filter(Boolean);
  const ticked = r ? r.rows.filter((row) => !row.current.length && draft[row.name]?.on) : [];
  async function putLive() {
    if (!r || !ticked.length) return;
    setPub({ busy: true });
    const values = Object.fromEntries(ticked.map((row) => [row.name, split(row, draft[row.name].v)]));
    const d = await api({ op: "fill", asin: r.asin, values });
    if (!d.ok) { setPub({ err: d.error ?? "Nothing was changed. Try again." }); return; }
    setPub({ done: d.edits, warn: d.warnings?.length ? d.warnings : undefined });
    setSaved((s) => ({ ...s, [r.asin]: { ...r, rows: r.rows.map((row) => (values[row.name] ? { ...row, current: values[row.name] } : row)), filled: r.filled + ticked.length } }));
  }
  async function undo(id: string, attribute?: string) {
    if (!r) return;
    setUndoing(id);
    const d = await api({ op: "undo_detail", edit: id });
    setUndoing("");
    if (!d.ok) { setPub((x) => ({ ...x, err: d.error ?? "Couldn't undo. Try again." })); return; }
    setPub((x) => ({ ...x, done: x.done?.filter((e) => e.id !== id) }));
    setSaved((s) => ({ ...s, [r.asin]: { ...r, rows: r.rows.map((row) => (row.name === attribute ? { ...row, current: [] } : row)), filled: Math.max(0, r.filled - 1) } }));
  }

  const missing = r ? r.rows.filter((row) => !row.current.length) : [];
  const due = r && Date.now() - Date.parse(r.at) >= DETAILS_DAYS * 86_400_000;
  return (
    <section className="ar-card" id="details">
      <div className="ar-card-top">
        <div>
          <h2>Product details AI reads</h2>
          <p className="muted">AI shopping assistants answer from a product&apos;s details on Amazon (material, special features, what it&apos;s for, how many), not only the title and bullets. Rocco checks which of the details Amazon has for this kind of product are empty, and fills them with you.</p>
        </div>
      </div>
      <div className="ar-pick">
        <label className="ar-label" htmlFor="ad-sku">Product</label>
        <select id="ad-sku" value={sku} onChange={(e) => pick(e.target.value)}>
          {products.map((x) => <option key={x.sku} value={x.sku}>{x.title.slice(0, 80)} ({x.asin || x.sku})</option>)}
        </select>
        <button className="btn small" disabled={busy || !p} onClick={check}>{busy ? "Checking…" : r ? "Check again" : "Check the details"}</button>
      </div>
      {/* lib/ai-details-account.ts: listing read, catalog export (polled every 5 s), field list (first time per product type), one Claude call. */}
      <Waiting active={busy} title="Checking this product's details" total={80} steps={[
        { at: 0, text: "Reading the live listing from Amazon" },
        { at: 6, text: "Reading Amazon's catalog record for this product" },
        { at: 35, text: "Reading the list of details Amazon has for this kind of product" },
        { at: 45, text: "Finding the details that are empty on Amazon" },
        { at: 50, text: "Rocco looks for each one in your listing's own words" },
      ]} />
      {err && (err.off
        ? <div className="rd-empty"><b>One switch in DataDoe first.</b><span>{err.text}</span></div>
        : <p className="err" role="status">{err.text}</p>)}
      {r && !busy && (
        <div className="ar-result">
          {due && <p className="fine">This check is over {DETAILS_DAYS} days old. Check it again: Amazon or another seller may have changed the catalog.</p>}
          <p><b>{r.filled} of {r.total}</b> details AI reads are filled in on Amazon for this product.</p>
          {r.total === 0 && <p className="fine">Amazon has no simple details Rocco can fill for this product type. Title, bullets and A+ (the check above) are what count here.</p>}
          {missing.length > 0 && (
            <>
              <p><b>{missing.length} empty.</b> {missing.some((m) => m.suggest?.length) ? "Rocco filled in what your listing already says (the quote shows where). Type the rest, or leave them unticked." : "Your listing doesn't say these, so type the ones you know and leave the rest unticked."}</p>
              <ul className="ar-list">
                {missing.map((row) => {
                  const d = draft[row.name] ?? { on: false, v: "" };
                  const set = (x: Partial<typeof d>) => setDraft((all) => ({ ...all, [row.name]: { ...d, ...x } }));
                  return (
                    <li key={row.name} className="ad-row">
                      <label className="ad-name"><input type="checkbox" checked={d.on} disabled={!canWrite} onChange={(e) => set({ on: e.target.checked })} /> <span><b>{row.title}</b>{row.multi && !(row.options?.length && row.strict) && <small>Several allowed, separate with commas</small>}</span></label>
                      {row.options?.length && row.strict
                        ? <select value={d.v} disabled={!canWrite} aria-label={row.title} onChange={(e) => set({ v: e.target.value, on: !!e.target.value })}><option value="">Pick one</option>{row.options.map((o) => <option key={o} value={o}>{shown(row, o)}</option>)}</select>
                        : <input className="ar-input" value={d.v} disabled={!canWrite} inputMode={row.kind === "number" ? "numeric" : undefined} aria-label={row.title} placeholder={row.options?.slice(0, 3).map((o) => shown(row, o)).join(", ") || row.hint.slice(0, 70)} onChange={(e) => set({ v: e.target.value, on: !!e.target.value.trim() })} />}
                      {row.quote && <span className="ad-quote">Your listing says: &ldquo;{row.quote}&rdquo;</span>}
                    </li>
                  );
                })}
              </ul>
              {!canWrite ? <p className="fine">Copy these into Seller Central, or {upgrade ? <a href={upgrade}>start Rocco</a> : "start Rocco"} to fill them on Amazon with Undo.</p> : (
                <div className="ar-draft-btns">
                  <button className="btn small" disabled={pub.busy || !ticked.length || ticked.some((row) => !draft[row.name].v.trim())} onClick={putLive}>{pub.busy ? "Putting them live…" : `Put ${ticked.length || ""} detail${ticked.length === 1 ? "" : "s"} live`}</button>
                  <span className="fine">Rocco only fills empty details and never changes one Amazon already shows.</span>
                </div>
              )}
              {/* fillDetails: dry run, Amazon's preview (VERIFY), the write, Amazon's answer (lib/listings.ts verifiedWrite). */}
              <Waiting active={!!pub.busy} title="Putting the details live" total={36} steps={[
                { at: 0, text: "Checking every value against Amazon's rules (nothing changes yet)" },
                { at: 4, text: "Amazon previews the change for errors" },
                { at: 13, text: "Saving the details in Amazon" },
                { at: 16, text: "Waiting for Amazon to confirm" },
                { at: 30, text: "Writing it in your change log with Undo" },
              ]} />
            </>
          )}
          {pub.err && <p className="err" role="status">{pub.err}</p>}
          {pub.done && pub.done.length > 0 && (
            <div className="ar-fix">
              <p><b>Sent to Amazon.</b> Amazon can take up to a day to show new details on the page.</p>
              <ul>{pub.done.map((e) => <li key={e.id}>{r.rows.find((x) => x.name === e.attribute)?.title ?? e.attribute}: {[e.after].flat().map((v) => { const row = r.rows.find((x) => x.name === e.attribute); return row ? shown(row, v) : v; }).join(", ")} <button className="linkbtn" disabled={undoing === e.id} onClick={() => undo(e.id, e.attribute)}>{undoing === e.id ? "Undoing…" : "Undo"}</button></li>)}</ul>
              {pub.warn && <p className="fine">Amazon&apos;s notes: {pub.warn.slice(0, 3).join(" · ")}</p>}
            </div>
          )}
          {r.rows.some((row) => row.current.length) && (
            <details className="fine"><summary>Details Amazon already shows ({r.rows.filter((row) => row.current.length).length})</summary>
              <ul>{r.rows.filter((row) => row.current.length).map((row) => <li key={row.name}><b>{row.title}:</b> {row.current.map((v) => shown(row, v)).join(", ")}</li>)}</ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
