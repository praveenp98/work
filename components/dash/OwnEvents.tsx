"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OwnEvent } from "@/lib/rules/listing-calendar";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const when = (d: string) => `${MONTHS[Number(d.slice(0, 2)) - 1]} ${Number(d.slice(3))}`;

type Res = { ok: boolean; error?: string; events?: OwnEvent[] };

/**
 * The seller's own moments on the listing calendar: a launch, a sale, a product's own season. Each repeats every year,
 * for one product or all. Rocco re-plans three weeks before, with the seller's words. Settings only: Amazon is untouched.
 */
export function OwnEvents({ token, accountId, products, initial, canEdit }: { token: string; accountId: string; products: { sku: string; title: string }[]; initial: OwnEvent[]; canEdit: boolean }) {
  const router = useRouter();
  const [events, setEvents] = useState(initial);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ name: "", month: String(new Date().getMonth() + 1), day: "1", sku: "", words: "" });
  const title = (sku?: string) => (sku ? products.find((p) => p.sku === sku)?.title.slice(0, 48) ?? `SKU ${sku}` : "All products");

  async function send(body: Record<string, unknown>): Promise<Res> {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/w/listings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account: accountId, ...body }) });
      const j = (await r.json().catch(() => ({}))) as Res;
      if (j.events) { setEvents(j.events); router.refresh(); }
      if (!r.ok || !j.ok) setErr(j.error ?? "Couldn't save that. Try again in a minute.");
      return { ...j, ok: r.ok && j.ok };
    } catch { setErr("Couldn't reach Rocco. Try again in a minute."); return { ok: false }; }
    finally { setBusy(false); }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await send({ op: "event_add", name: f.name, month: Number(f.month), day: Number(f.day), sku: f.sku, words: f.words });
    if (r.ok) { setF({ ...f, name: "", words: "" }); setOpen(false); }
  }

  return (
    <section className="lc-own" aria-labelledby="lc-own-h">
      <div className="lc-own-head">
        <div>
          <h3 id="lc-own-h">Your own events</h3>
          <p className="fine">A launch, your own sale, the month your product sells most. Each one repeats every year. Rocco re-plans the listing three weeks before, using your words.</p>
        </div>
        {canEdit && !open && <button className="btn small ghost" onClick={() => setOpen(true)}>Add an event</button>}
      </div>

      {events.length > 0 && (
        <ul className="lc-own-list">
          {events.map((e) => (
            <li key={e.id}>
              <span className="lc-own-date">{when(e.date)}</span>
              <span className="lc-own-name"><b>{e.name}</b><span className="fine">{title(e.sku)}{e.words.length ? ` · ${e.words.join(", ")}` : ""}</span></span>
              {canEdit && <button className="lc-own-x" onClick={() => send({ op: "event_remove", id: e.id })} disabled={busy} aria-label={`Remove ${e.name}`}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {!events.length && !open && <p className="fine">None yet. Amazon&apos;s events and the marketplace&apos;s holidays are already on the calendar above.</p>}

      {open && (
        <form className="lc-own-form" onSubmit={add}>
          <label>Event<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} placeholder="Spring launch, our anniversary sale" required /></label>
          <label>Month<select value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
          <label>Day<input type="number" min={1} max={31} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} required /></label>
          <label>Product<select value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })}><option value="">All products</option>{products.map((p) => <option key={p.sku} value={p.sku}>{p.title.slice(0, 60)}</option>)}</select></label>
          <label className="wide">Words shoppers use around it <span className="fine">(comma separated, up to 6)</span><input value={f.words} onChange={(e) => setF({ ...f, words: e.target.value })} placeholder="spring cleaning, gift for teacher" /></label>
          <div className="lc-own-go">
            <button className="btn small" disabled={busy}>{busy ? "Saving…" : "Save event"}</button>
            <button type="button" className="btn small ghost" onClick={() => { setOpen(false); setErr(""); }}>Cancel</button>
          </div>
        </form>
      )}
      {err && <p className="lc-err" role="alert">{err}</p>}
    </section>
  );
}
