"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { Coverage, Invoice } from "@/lib/invoices";
import { Waiting } from "@/components/Waiting";

type Row = Invoice & { problems: string[] };
type Product = { asin: string; title: string };
const STATUS = { none: "No invoice", short: "Short", covered: "Covered" } as const;

/**
 * Invoice vault (lib/invoices.ts): upload supplier invoices and receipts, Claude reads them, lines match to the
 * seller's ASINs, coverage per ASIN shows gaps, and "Download pack" gives one PDF per ASIN to upload in Seller Central.
 */
export function InvoiceVault({ token, account, products, steps, rules }: { token: string; account: string; products: Product[]; steps: string[]; rules: string[] }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [cov, setCov] = useState<Coverage[]>([]);
  const [busy, setBusy] = useState("");
  const [cur, setCur] = useState<{ n: number; of: number; name: string } | null>(null);
  const [err, setErr] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const apply = (d: { ok: boolean; invoices?: Row[]; coverage?: Coverage[]; error?: string }) => {
    if (d.ok) { setList(d.invoices ?? []); setCov(d.coverage ?? []); }
    return d;
  };
  const post = (body: object) => fetch("/api/w/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, ...body }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

  useEffect(() => { post({ op: "list" }).then(apply); }, [account]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(files: FileList | File[] | null) {
    const fs = [...(files ?? [])].slice(0, 30);
    if (!fs.length) return;
    const errors: string[] = [];
    for (let n = 0; n < fs.length; n++) {
      setBusy(fs.length > 1 ? `Reading ${n + 1} of ${fs.length}: ${fs[n].name}` : `Reading ${fs[n].name}`);
      setCur({ n, of: fs.length, name: fs[n].name });
      const form = new FormData();
      form.set("t", token); form.set("account", account); form.set("file", fs[n]);
      const d = await fetch("/api/w/invoices", { method: "POST", body: form }).then((r) => r.json()).catch(() => ({ ok: false, error: `${fs[n].name}: no connection.` }));
      if (!apply(d).ok) errors.push(d.error ?? `${fs[n].name}: try again.`);
      if (d.error && /today|minute/.test(d.error)) break;
    }
    setBusy(""); setCur(null); setErr(errors);
    track("invoices_uploaded", { files: fs.length, failed: errors.length });
    if (input.current) input.current.value = "";
  }
  async function match(id: string, line: number, asin: string) {
    const d = await post({ op: "match", id, line, asin: asin || null });
    if (!apply(d).ok) setErr([d.error ?? "Try again."]);
  }
  async function remove(r: Row) {
    if (!confirm(`Delete ${r.supplier || r.file.name}${r.date ? ` (${r.date})` : ""}? The file is removed too.`)) return;
    const d = await post({ op: "delete", id: r.id });
    if (!apply(d).ok) setErr([d.error ?? "Try again."]);
  }

  const counts = { none: cov.filter((c) => c.status === "none").length, short: cov.filter((c) => c.status === "short").length, covered: cov.filter((c) => c.status === "covered").length };
  const titleOf = (asin: string) => products.find((p) => p.asin === asin)?.title ?? "";

  return (
    <div className="iv">
      <label
        className={`iv-drop${drag ? " on" : ""}${busy ? " busy" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) upload(e.dataTransfer.files); }}
      >
        <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png" multiple hidden disabled={!!busy} onChange={(e) => upload(e.target.files)} />
        <strong>{busy || "Drop invoices and receipts here"}</strong>
        <span>{busy ? "Keep this page open until every file is read." : "PDF, JPG or PNG, up to 10 MB each. Or tap to choose files."}</span>
      </label>
      {/* app/api/w/invoices upload: save to the private bucket, one Claude read of the file (lib/invoices.ts), match lines to ASINs. One file at a time. */}
      {cur && <Waiting key={cur.n} active title={cur.of > 1 ? `Reading invoice ${cur.n + 1} of ${cur.of}` : "Reading your invoice"} total={15} steps={[
        { at: 0, text: `Saving ${cur.name} to your private invoice folder` },
        { at: 2, text: "Rocco reads the supplier, date and every line" },
        { at: 12, text: "Matching each line to your ASINs" },
      ]} />}
      {err.length > 0 && <ul className="iv-err" role="alert">{err.map((e, i) => <li key={i}>{e}</li>)}</ul>}

      {list === null ? <p className="fine">Loading your invoices…</p> : (
        <>
          <h2>Your products</h2>
          {cov.length === 0 ? (
            <p className="fine">No sales in the last 30 days yet and no invoices matched. Upload invoices and they&apos;ll show here per ASIN.</p>
          ) : (
            <>
              <p className="iv-sum">
                {counts.none > 0 && <span className="iv-pill none">{counts.none} with no invoice</span>}
                {counts.short > 0 && <span className="iv-pill short">{counts.short} short</span>}
                {counts.covered > 0 && <span className="iv-pill covered">{counts.covered} covered</span>}
                <span className="fine">Compared with units sold in the last 30 days. Invoices count when dated in the last 365 days.</span>
              </p>
              <ul className="iv-cov">
                {cov.map((c) => (
                  <li key={c.asin}>
                    <div>
                      <b>{c.title || titleOf(c.asin) || c.asin}</b>
                      <small>{c.asin}{c.sku ? ` · ${c.sku}` : ""}</small>
                    </div>
                    <div className="iv-nums">
                      <span><b>{c.sold30}</b> sold</span>
                      <span><b>{c.invoiced}</b> invoiced</span>
                      <span className={`iv-pill ${c.status}`}>{STATUS[c.status]}{c.status === "short" ? ` by ${c.gap}` : ""}</span>
                    </div>
                    {c.invoices > 0
                      ? <a className="btn small" href={`/api/w/invoices/pack?t=${encodeURIComponent(token)}&account=${encodeURIComponent(account)}&asin=${c.asin}`} onClick={() => track("invoice_pack_download", { status: c.status })}>Download pack ({c.invoices})</a>
                      : <button className="btn small ghost" type="button" onClick={() => input.current?.click()} disabled={!!busy}>Add invoices</button>}
                  </li>
                ))}
              </ul>
            </>
          )}

          <details className="iv-steps">
            <summary>When Amazon asks for invoices</summary>
            <ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol>
            <p><b>What Amazon looks for on each invoice</b></p>
            <ul>{rules.map((s) => <li key={s}>{s}</li>)}</ul>
            <p className="fine">Amazon decides whether to accept them. Receipts from retail stores aren&apos;t accepted for every complaint or category; the notice in Account Health says what Amazon wants for yours.</p>
          </details>

          <h2>Invoices ({list.length})</h2>
          {list.length === 0 ? <p className="fine">Nothing uploaded yet. Start with the products that sell the most.</p> : (
            <ul className="iv-list">
              {list.map((r) => {
                const units = r.items.reduce((s, i) => s + i.qty, 0);
                return (
                  <li key={r.id} className={r.status === "failed" ? "bad" : ""}>
                    <button type="button" className="iv-head" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>
                      <span><b>{r.supplier || r.file.name}</b><small>{[r.date, r.orderNo && `#${r.orderNo}`, units ? `${units} units` : "", r.total ? `${r.currency || ""} ${r.total.toFixed(2)}`.trim() : ""].filter(Boolean).join(" · ")}</small></span>
                      {r.problems.length > 0 ? <span className="iv-pill short">{r.problems.length} to check</span> : <span className="iv-pill covered">Looks complete</span>}
                    </button>
                    {open === r.id && (
                      <div className="iv-body">
                        {r.problems.length > 0 && <ul className="iv-probs">{r.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
                        {r.status === "read" && (
                          <>
                            <p className="fine">Bought by {r.buyer || "(no name)"}{r.buyerAddress ? `, ${r.buyerAddress}` : ""}. From {r.supplier || "(no name)"}{r.supplierAddress ? `, ${r.supplierAddress}` : ""}.</p>
                            <table className="iv-lines">
                              <thead><tr><th>Line</th><th>Qty</th><th>Your product</th></tr></thead>
                              <tbody>
                                {r.items.map((i, n) => (
                                  <tr key={n}>
                                    <td>{i.title}{i.upc ? <small> UPC {i.upc}</small> : null}</td>
                                    <td>{i.qty}</td>
                                    <td>
                                      <select value={i.asin ?? ""} onChange={(e) => match(r.id, n, e.target.value)} aria-label={`Product for ${i.title}`}>
                                        <option value="">Not one of mine</option>
                                        {i.asin && !products.some((p) => p.asin === i.asin) && <option value={i.asin}>{i.asin}</option>}
                                        {products.map((p) => <option key={p.asin} value={p.asin}>{p.title.slice(0, 60)} ({p.asin})</option>)}
                                      </select>
                                      {i.matchedBy === "auto" && <small> matched by Rocco</small>}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </>
                        )}
                        <p className="iv-acts">
                          <a href={`/api/w/invoices/file?t=${encodeURIComponent(token)}&id=${r.id}`} target="_blank" rel="noreferrer">Open the original</a>
                          <button type="button" className="linkbtn danger" onClick={() => remove(r)}>Delete</button>
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
