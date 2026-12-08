"use client";
import { useEffect, useRef, useState } from "react";
import { LoadingText } from "@/components/LoadingText";
import type { Concept, Creative, CreativeKind } from "@/lib/creative";

type Product = { sku: string; asin: string; title: string };

/**
 * Listing and A+ images on demand: Rocco (Opus) plans the images from the listing, Nano Banana Pro (Google Gemini)
 * renders each from the product's real photo, the seller picks one and Rocco puts it into a listing image slot (Amazon
 * checks it first). Each product counts as one listing makeover: 10 included with Hire Rocco, then $19 each.
 */
export function ImageStudio({ token, account, products }: { token: string; account: string; products: Product[] }) {
  const [sku, setSku] = useState(products[0]?.sku ?? "");
  const [kind, setKind] = useState<CreativeKind>("listing");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [refs, setRefs] = useState<string[]>([]);
  const [items, setItems] = useState<Creative[]>([]);
  const [making, setMaking] = useState<string[]>([]);
  const [credits, setCredits] = useState<{ used: number; total: number; left: number; buyUrl?: string | null; priceUsd?: number } | null>(null);
  const post = (body: Record<string, unknown>) => fetch("/api/w/creative", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, ...body }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "Network hiccup. Try again." }));

  useEffect(() => { post({ op: "credits" }).then((r) => r.ok && setCredits(r)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { post({ op: "list", sku }).then((r) => r.ok && setItems(r.items ?? [])); setConcepts([]); setPhotos([]); setRefs([]); }, [sku]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll renders that are still going.
  const itemsRef = useRef(items); itemsRef.current = items;
  useEffect(() => {
    const t = setInterval(async () => {
      const pending = itemsRef.current.filter((x) => x.status === "rendering");
      if (!pending.length) return;
      for (const p of pending) {
        const r = await post({ op: "status", id: p.id });
        if (r.ok && r.item && r.item.status !== "rendering") setItems((xs) => xs.map((x) => (x.id === p.id ? r.item : x)));
      }
    }, 4000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function plan() {
    setBusy(true); setErr(""); setConcepts([]);
    const r = await post({ op: "plan", sku, kind, note });
    if (r.ok) { setConcepts(r.concepts); setPhotos(r.photos ?? []); setRefs((r.photos ?? []).slice(0, 1)); } else setErr(r.error ?? "Couldn't plan images.");
    setBusy(false);
  }
  async function upload(f: File) {
    const fd = new FormData(); fd.set("t", token); fd.set("account", account); fd.set("file", f);
    const r = await fetch("/api/w/creative", { method: "POST", body: fd }).then((x) => x.json()).catch(() => ({ ok: false }));
    if (r.ok) { setPhotos((p) => [r.url, ...p]); setRefs((x) => [r.url, ...x].slice(0, 3)); } else setErr(r.error ?? "Upload failed.");
  }
  async function render(c: Concept) {
    setErr(""); setMaking((m) => [...m, keyOf(c)]);
    const r = await post({ op: "render", sku, kind, concept: c, refs });
    setMaking((m) => m.filter((t) => t !== keyOf(c)));
    if (r.item) setItems((xs) => [r.item, ...xs]);
    if (r.credits) setCredits((x) => ({ ...(x ?? {}), ...r.credits }));
    if (r.makeover) setCredits((x) => ({ ...(x ?? { used: 0, total: 0, left: 0 }), buyUrl: r.buyUrl }));
    if (!r.ok) setErr(r.error ?? "Couldn't make the image.");
    return !!r.ok;
  }
  // One full run (Praveen, Dec 8): every planned image, 3 at a time, each landing in its own card.
  const [allBusy, setAllBusy] = useState(false);
  async function renderAll() {
    setAllBusy(true);
    const todo = concepts.filter((c) => !latest(c) || latest(c)!.status === "failed");
    let stop = false;
    const worker = async () => { while (!stop && todo.length) { const c = todo.shift()!; if (!(await render(c))) stop = true; } };
    await Promise.all([worker(), worker(), worker()]);
    setAllBusy(false);
  }
  // Put every ready listing image into its planned slot (each one checked by Amazon first).
  const [placing, setPlacing] = useState("");
  async function placeAll() {
    const ready = concepts.map((c) => latest(c)).filter((it): it is Creative => !!it && it.kind === "listing" && it.status === "ready" && it.images.length > 0);
    let ok = 0;
    for (const it of ready) {
      setPlacing(`Putting image ${it.concept.slot} on the listing… (${ok + 1} of ${ready.length})`);
      const r = await post({ op: "use", id: it.id, url: it.images[0], slot: Number(it.concept.slot) || 2 });
      if (r.item) setItems((xs) => xs.map((x) => (x.id === r.item.id ? r.item : x)));
      if (r.ok) ok++; else { setErr(r.error ?? `Amazon didn't take image ${it.concept.slot}.`); break; }
    }
    setPlacing(ok ? `✓ ${ok} image${ok === 1 ? "" : "s"} sent to Amazon. They show on the listing once Amazon processes them (usually within an hour).` : "");
  }
  const keyOf = (c: Concept) => `${c.slot}|${c.title}`;
  // The newest image made from a concept (items are newest first).
  const latest = (c: Concept) => items.find((it) => it.concept.slot === c.slot && it.concept.title === c.title);

  const product = products.find((p) => p.sku === sku);
  const inPlan = new Set(concepts.map((c) => latest(c)?.id).filter(Boolean));
  const earlier = items.filter((it) => !inPlan.has(it.id));
  const readyListing = concepts.filter((c) => { const it = latest(c); return it && kind === "listing" && it.status === "ready"; }).length;
  const left = concepts.filter((c) => { const it = latest(c); return !it || it.status === "failed"; }).length;
  return (
    <div className="is">
      <section className="is-pick">
        <label>Product
          <select value={sku} onChange={(e) => setSku(e.target.value)}>{products.map((p) => <option key={p.sku} value={p.sku}>{p.title.slice(0, 70)} · {p.sku}</option>)}</select>
        </label>
        <div className="is-kind" role="radiogroup" aria-label="What to make">
          <button role="radio" aria-checked={kind === "listing"} className={kind === "listing" ? "on" : ""} onClick={() => setKind("listing")}>Listing images <small>slots 2–7, square</small></button>
          <button role="radio" aria-checked={kind === "aplus"} className={kind === "aplus" ? "on" : ""} onClick={() => setKind("aplus")}>A+ images <small>banner + feature tiles</small></button>
        </div>
        <label>Anything Rocco should know? <em>(optional)</em>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. our buyers are new runners; keep it bright and outdoorsy" />
        </label>
        <button className="btn" disabled={busy || !sku} onClick={plan}>{busy ? "Planning…" : concepts.length ? "Plan again" : "Plan my images"}</button>
        {busy && <LoadingText className="is-plan-wait" steps={["Reading this listing from Amazon…", "Finding the searches that sell this product…", "Picking what each image has to prove…", "Writing a brief for every image…", "Almost there…"]} every={6000} />}
        <p className="fine">Rocco keeps your main white-background image. Every new image starts from your real product photo, so the product stays exactly as it is. Amazon's image rules are built in: no badges, prices, reviews or claims your listing doesn't make.</p>
      </section>

      {credits && <p className="fine is-credits">Listing makeovers: <b>{credits.left} of {credits.total} left</b>. One product = one makeover, however many images you make for it.{credits.left === 0 && credits.buyUrl ? <> <a className="btn small" href={credits.buyUrl}>Add a makeover · ${credits.priceUsd ?? 19}</a></> : null}</p>}
      {err && <p className="err">{err}</p>}

      {concepts.length > 0 && (
        <section className="is-refs">
          <b>Product photo to work from</b> <small>(pick 1–3; the first matters most)</small>
          <div className="is-thumbs">
            {photos.map((u) => <button key={u} className={refs.includes(u) ? "on" : ""} onClick={() => setRefs((x) => (x.includes(u) ? x.filter((y) => y !== u) : [...x, u].slice(0, 3)))}><img src={u} alt="" /></button>)}
            <label className="is-up">+ Upload<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
          </div>
          {!photos.length && <p className="fine">Amazon didn't send this product's photos, so upload a clear photo of it (JPG/PNG).</p>}
        </section>
      )}

      {concepts.length > 0 && (
        <div className="is-bar">
          <div><b>{concepts.length} images planned</b><small>{left ? `${left} to make · about a minute each, 3 at a time` : "All made. Edit a brief and remake any one."}</small></div>
          <div className="is-bar-act">
            {left > 0 && <button className="btn" disabled={allBusy || !refs.length} onClick={renderAll}>{allBusy ? `Making ${making.length || ""}…` : left === concepts.length ? `Make all ${left}` : `Make the other ${left}`}</button>}
            {readyListing > 0 && <button className="btn ghost" disabled={!!placing && !placing.startsWith("✓")} onClick={placeAll}>Put {readyListing === 1 ? "it" : `all ${readyListing}`} on my listing</button>}
          </div>
          {placing && <p className={placing.startsWith("✓") ? "ok" : "fine"}>{placing}</p>}
        </div>
      )}

      {concepts.length > 0 && (
        <ol className="is-concepts">
          {concepts.map((c, i) => <ConceptCard key={`${c.slot}-${i}`} c={c} kind={kind} item={latest(c)} making={making.includes(keyOf(c))} canRender={refs.length > 0} token={token} account={account} onChange={(nc) => setConcepts((cs) => cs.map((x, k) => (k === i ? nc : x)))} onRender={() => render(c)} onUpdate={(n) => setItems((xs) => xs.map((x) => (x.id === n.id ? n : x)))} />)}
        </ol>
      )}

      {earlier.length > 0 && (
        <section className="is-made">
          <h3>{concepts.length ? "Earlier images" : "Images"} for {product?.title.slice(0, 60) ?? sku}</h3>
          <div className="is-grid">{earlier.map((it) => <div key={it.id} className="is-m"><small>{it.concept.title} · {new Date(it.at).toLocaleDateString()}</small><Made it={it} token={token} account={account} onUpdate={(n) => setItems((xs) => xs.map((x) => (x.id === n.id ? n : x)))} /></div>)}</div>
          <p className="fine">Images are saved in your Rocco. Download any you also want to keep yourself.</p>
        </section>
      )}
    </div>
  );
}

function ConceptCard({ c, kind, item, making, canRender, token, account, onChange, onRender, onUpdate }: { c: Concept; kind: CreativeKind; item?: Creative; making: boolean; canRender: boolean; token: string; account: string; onChange: (c: Concept) => void; onRender: () => void; onUpdate: (c: Creative) => void }) {
  const [open, setOpen] = useState(false);
  const has = item && item.status !== "failed" && item.images.length > 0;
  return (
    <li className={`is-c${has ? " has-img" : ""}`}>
      <div className="is-c-h"><span className="is-slot">{kind === "listing" ? `Image ${c.slot}` : c.slot}</span><b>{c.title}</b><small>{c.aspect}</small></div>
      {making ? <div className="is-wait" style={{ aspectRatio: c.aspect.replace(":", " / ") }}>Making it… about a minute</div>
        : has ? <Made it={item!} token={token} account={account} onUpdate={onUpdate} />
        : <p>{c.why}</p>}
      {item?.status === "failed" && !making && <p className="err">{item.error ?? "It didn't work. Try again or edit the brief."}</p>}
      {open ? <textarea rows={5} value={c.prompt} onChange={(e) => onChange({ ...c, prompt: e.target.value })} /> : <button className="linkbtn" onClick={() => setOpen(true)}>{has ? "Edit the brief" : "See or edit the brief"}</button>}
      {!making && (!has || open) && <button className={`btn small${has ? " ghost" : ""}`} disabled={!canRender} onClick={onRender}>{has ? "Make it again" : "Make this image"}</button>}
    </li>
  );
}

function Made({ it, token, account, onUpdate }: { it: Creative; token: string; account: string; onUpdate: (c: Creative) => void }) {
  const [slot, setSlot] = useState(Number(it.concept.slot) || 2);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function use(url: string) {
    setBusy(true); setMsg("");
    const r = await fetch("/api/w/creative", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, op: "use", id: it.id, url, slot }) }).then((x) => x.json()).catch(() => ({ ok: false }));
    if (r.item) onUpdate(r.item);
    setMsg(r.ok ? `✓ Sent to Amazon as image ${slot}. It shows on the listing once Amazon processes it (usually within an hour).${r.warnings?.length ? ` Amazon noted: ${r.warnings[0]}` : ""}` : r.error ?? "Amazon didn't take it.");
    setBusy(false);
  }
  return (
    <div className={`is-made1 s-${it.status}`}>
      {it.status === "rendering" && <div className="is-wait">Making it… (about a minute)</div>}
      {it.status === "failed" && <p className="err">{it.error ?? "It didn't work. Try again or edit the brief."}</p>}
      {it.images.map((u, i) => (
        <div key={u} className="is-img">
          <img src={u} alt={it.concept.title} />
          <div className="is-act">
            <a className="btn ghost small" href={`/api/w/creative/file?t=${encodeURIComponent(token)}&id=${it.id}&i=${i}`} download>Download</a>
            {it.kind === "listing" && it.status !== "used" && (
              <>
                <select value={slot} onChange={(e) => setSlot(Number(e.target.value))} aria-label="Image slot">{[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Image {n}</option>)}</select>
                <button className="btn small" disabled={busy} onClick={() => use(u)}>{busy ? "Checking with Amazon…" : "Put on my listing"}</button>
              </>
            )}
            {it.status === "used" && it.usedUrl === u && <span className="ok">✓ On the listing as image {it.usedSlot}</span>}
          </div>
        </div>
      ))}
      {it.kind === "aplus" && it.status === "ready" && <p className="fine">Add it in Seller Central → Advertising → A+ Content Manager.</p>}
      {msg && <p className={msg.startsWith("✓") ? "ok" : "err"}>{msg}</p>}
    </div>
  );
}
