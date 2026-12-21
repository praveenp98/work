"use client";
import { useState } from "react";

type Part = "title" | "bullets" | "keywords";
const LABEL: Record<Part, string> = { title: "title", bullets: "bullets", keywords: "search terms" };

const post = (body: object) => fetch("/api/w/products", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

/**
 * "Put your kit live" on the Products page: each part of the kit's copy goes on the live listing only when the seller
 * taps it (the same verified write + Undo as editing a listing by hand: lib/listing-write.ts via /api/w/products).
 */
export function KitLive({ token, account, sku, name, copy, hire, images }: { token: string; account: string; sku: string; name: string; copy: { title?: string; bullets?: string[]; searchTerms?: string }; hire?: string; images: string }) {
  const [done, setDone] = useState<Partial<Record<Part, string>>>({});
  const [busy, setBusy] = useState<Part | "">("");
  const [msg, setMsg] = useState("");
  const value = (p: Part) => (p === "title" ? copy.title : p === "bullets" ? copy.bullets : copy.searchTerms);
  const parts = (["title", "bullets", "keywords"] as Part[]).filter((p) => { const v = value(p); return Array.isArray(v) ? v.length : !!v; });

  async function live(p: Part) {
    setBusy(p); setMsg("");
    const d = await post({ t: token, account, op: p, sku, value: value(p) });
    setBusy("");
    if (d?.audit && hire) { window.location.href = hire; return; }
    if (d.ok && d.edit?.id) { setDone({ ...done, [p]: d.edit.id }); setMsg(`Your ${LABEL[p]} is live in Amazon. The old version is saved.`); }
    else setMsg(d.error ?? "Amazon didn't take it. Nothing was changed.");
  }
  async function undo(p: Part) {
    setBusy(p); setMsg("");
    const d = await post({ t: token, account, op: "undo", edit: done[p] });
    setBusy("");
    if (d.ok) { const n = { ...done }; delete n[p]; setDone(n); setMsg(`Your old ${LABEL[p]} is back.`); } else setMsg(d.error ?? "Couldn't undo. Try again.");
  }

  return (
    <section className="lk-card" aria-label="Your launch kit">
      <h2>Put your launch kit live: {name}</h2>
      <p className="fine">Each part goes on {sku} only when you tap it. Amazon checks it first, and Undo puts the old version back.</p>
      {parts.length === 0 && <p className="fine">This kit has no copy yet. Add it on the launch kit page.</p>}
      <ul className="lk-parts">
        {parts.map((p) => {
          const v = value(p);
          return (
            <li key={p}>
              <div><b>{LABEL[p][0].toUpperCase() + LABEL[p].slice(1)}</b>{Array.isArray(v) ? <ul>{v.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p>{v}</p>}</div>
              {done[p]
                ? <span className="lk-done">Live <button type="button" className="linkbtn" disabled={!!busy} onClick={() => undo(p)}>Undo</button></span>
                : <button type="button" className="btn small" disabled={!!busy} onClick={() => live(p)}>{busy === p ? "Checking with Amazon…" : `Put the ${LABEL[p]} live`}</button>}
            </li>
          );
        })}
      </ul>
      {msg && <p className="lk-msg" role="status">{msg}</p>}
      <p className="fine">Next: <a href={images}>images and A+ page</a> from the image studio, then open {sku} below and tap Launch ads for the two launch campaigns.</p>
    </section>
  );
}
