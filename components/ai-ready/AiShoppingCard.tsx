"use client";
import "@/app/ai-ready.css";
import { useMemo, useState } from "react";
import { AI_READY_DAYS, fixAllBullets, hasGap, type AiReady } from "@/lib/ai-ready";
import { AiResult } from "./AiResult";
import { Waiting } from "@/components/Waiting";

/**
 * Products page: the AI shopping check per product (lib/ai-ready-account.ts → /api/w/ai-check). Fix all puts the new
 * bullets live through the normal listing write (/api/w/products op "bullets"), after the seller has filled every
 * [fill in] gap and said yes; Undo puts the old bullets back. A check is kept 30 days, then the card offers a fresh one.
 */
type Product = { sku: string; asin: string; title: string };
type Saved = AiReady;

export function AiShoppingCard({ token, account, products, initial, canWrite, upgrade }: { token: string; account: string; products: Product[]; initial: Saved[]; canWrite: boolean; upgrade?: string }) {
  const [saved, setSaved] = useState<Record<string, Saved>>(() => Object.fromEntries(initial.map((r) => [r.asin || r.sku || "", r])));
  const [sku, setSku] = useState(products[0]?.sku ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [oBusy, setOBusy] = useState(false);
  const [oErr, setOErr] = useState("");
  const [draft, setDraft] = useState<string[] | null>(null);
  const [pub, setPub] = useState<{ busy?: boolean; err?: string; edit?: string; done?: boolean; undone?: boolean }>({});
  const p = products.find((x) => x.sku === sku);
  const r = p ? saved[p.asin] ?? saved[p.sku] : undefined;
  const due = !r || Date.now() - Date.parse(r.at) >= AI_READY_DAYS * 86_400_000;
  const scored = useMemo(() => products.map((x) => ({ x, r: saved[x.asin] ?? saved[x.sku] })).filter((y) => y.r), [products, saved]);
  const api = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, ...body }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

  async function check() {
    if (!p) return;
    setBusy(true); setErr(""); setDraft(null); setPub({});
    const d = await api("/api/w/ai-check", { op: "check", sku: p.sku });
    setBusy(false);
    if (!d.ok) { setErr(d.error ?? "Try again."); return; }
    setSaved((s) => ({ ...s, [d.result.asin || p.sku]: d.result }));
  }
  async function outside() {
    if (!r) return;
    setOBusy(true); setOErr("");
    const d = await api("/api/w/ai-check", { op: "outside", asin: r.asin || r.sku });
    setOBusy(false);
    if (!d.ok) { setOErr(d.error ?? "Try again."); return; }
    setSaved((s) => ({ ...s, [r.asin || r.sku || ""]: { ...r, outside: d.outside } }));
  }
  async function publish() {
    if (!r?.sku || !draft) return;
    setPub({ busy: true });
    const d = await api("/api/w/products", { op: "bullets", sku: r.sku, value: draft.map((b) => b.trim()).filter(Boolean) });
    setPub(d.ok ? { done: true, edit: d.edit?.id } : { err: d.error ?? "Amazon didn't take the change. Nothing was changed." });
  }
  async function undo() {
    if (!pub.edit) return;
    setPub({ ...pub, busy: true });
    const d = await api("/api/w/products", { op: "undo", edit: pub.edit });
    setPub(d.ok ? { undone: true } : { ...pub, busy: false, err: d.error ?? "Undo didn't go through. Try again." });
  }

  const open = r ? r.score.half + r.score.missing : 0;
  return (
    <section className="ar-card">
      <div className="ar-card-top">
        <div>
          <h2>Ready for AI shopping?</h2>
          <p className="muted">Does each listing answer the questions shoppers ask AI shopping assistants? When Search Query Performance is on, the questions start from the searches your shoppers really typed.</p>
        </div>
        {scored.length > 1 && (
          <ul className="ar-mini" aria-label="Checked products">
            {scored.map(({ x, r: y }) => <li key={x.sku}><button className={x.sku === sku ? "on" : ""} onClick={() => { setSku(x.sku); setDraft(null); setPub({}); }}><b>{y!.score.answered}/{y!.score.total}</b> {x.title.slice(0, 38)}</button></li>)}
          </ul>
        )}
      </div>
      <div className="ar-pick">
        <label className="ar-label" htmlFor="ar-sku">Product</label>
        <select id="ar-sku" value={sku} onChange={(e) => { setSku(e.target.value); setDraft(null); setPub({}); setErr(""); }}>
          {products.map((x) => <option key={x.sku} value={x.sku}>{x.title.slice(0, 80)} ({x.asin || x.sku})</option>)}
        </select>
        <button className="btn small" disabled={busy || !p} onClick={check}>{busy ? "Checking…" : r ? "Check again" : "Check this product"}</button>
      </div>
      {/* lib/ai-ready-account.ts: listings read (polled every 3 s), the SQP export (polled every 5 s), one Claude call. */}
      <Waiting active={busy} title="Checking this product" total={90} steps={[
        { at: 0, text: "Reading the live listing from Amazon" },
        { at: 8, text: "Asking Amazon for the searches your shoppers typed (Search Query Performance)" },
        { at: 40, text: "Rocco writes the 20 questions shoppers ask about this product" },
        { at: 58, text: "Looking for each answer in your listing, word for word" },
        { at: 74, text: "Writing a fix for every question your listing misses" },
      ]} />
      {err && <p className="err" role="status">{err}</p>}
      {r && !busy && (
        <>
          {due && <p className="fine">This check is over {AI_READY_DAYS} days old. Shoppers&apos; searches change with the season, so check it again.</p>}
          <AiResult r={r} onOutside={outside} outsideBusy={oBusy} outsideErr={oErr} cta={r.fixes.bullets.length ? (
            !canWrite ? <p><b>Fix all {open}:</b> copy the fixes below, or {upgrade ? <a href={upgrade}>hire Rocco</a> : "hire Rocco"} to put the new bullets live with Undo.</p>
              : pub.done ? <><p><b>The new bullets are live on Amazon.</b> {pub.edit && <button className="linkbtn" disabled={pub.busy} onClick={undo}>{pub.busy ? "Undoing…" : "Undo"}</button>} {pub.err && <span className="err">{pub.err}</span>}</p>
              <Waiting active={!!pub.busy} title="Putting your old bullets back" total={28} steps={[{ at: 0, text: "Checking the old bullets with Amazon (nothing changes yet)" }, { at: 4, text: "Amazon previews the change for errors" }, { at: 13, text: "Putting the old bullets back in Amazon" }, { at: 16, text: "Waiting for Amazon to confirm" }]} /></>
              : pub.undone ? <p><b>Undone.</b> Your old bullets are back on Amazon.</p>
              : !draft ? <><p><b>Fix all {open}:</b> Rocco puts the new bullets in your listing. You read and edit them first.</p><button className="btn small" onClick={() => setDraft(fixAllBullets(r.fixes, r.bullets))}>Review the new bullets</button></>
              : (
                <div className="ar-draft">
                  <p><b>These replace your bullets on Amazon.</b> Edit anything. Undo puts the old ones back.</p>
                  {draft.map((b, i) => <textarea key={i} rows={3} value={b} aria-label={`Bullet ${i + 1}`} onChange={(e) => setDraft(draft.map((x, j) => (j === i ? e.target.value : x)))} />)}
                  {hasGap(draft) && <p className="err">Fill every [fill in: …] gap first.</p>}
                  {pub.err && <p className="err" role="status">{pub.err}</p>}
                  <div className="ar-draft-btns">
                    <button className="btn small" disabled={pub.busy || hasGap(draft) || !draft.some((b) => b.trim())} onClick={publish}>{pub.busy ? "Putting it live…" : "Put these bullets live"}</button>
                    <button className="linkbtn" onClick={() => setDraft(null)}>Cancel</button>
                  </div>
                  {/* /api/w/products op bullets: read listing, dry run, Amazon's preview, live write, its answer (lib/listings.ts verifiedWrite). */}
                  <Waiting active={!!pub.busy} title="Putting the new bullets live" total={36} steps={[
                    { at: 0, text: "Reading the live listing from Amazon" },
                    { at: 8, text: "Checking the new bullets against Amazon's rules (nothing changes yet)" },
                    { at: 12, text: "Amazon previews the change for errors" },
                    { at: 21, text: "Saving the new bullets in Amazon" },
                    { at: 24, text: "Waiting for Amazon to confirm they went live" },
                    { at: 32, text: "Keeping your old bullets so Undo is one tap" },
                  ]} />
                  <details className="fine"><summary>Your bullets now</summary><ul>{r.bullets.map((b) => <li key={b}>{b}</li>)}</ul></details>
                </div>
              )
          ) : undefined} />
        </>
      )}
    </section>
  );
}
