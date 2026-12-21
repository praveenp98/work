"use client";
import { asinFromLink } from "@/lib/amazon-page";
import { useEffect, useRef, useState } from "react";
import { LoadingText } from "@/components/LoadingText";
import { DownloadAll, fileLink } from "@/components/DownloadAll";
import type { Concept, Creative, CreativeKind } from "@/lib/creative";

type Product = { sku: string; asin: string; title: string };

/**
 * Listing and A+ images on demand: Rocco (Opus) plans the images from the listing, Nano Banana Pro (Google Gemini)
 * renders each from the product's real photo, the seller picks one and Rocco puts it into a listing image slot (Amazon
 * checks it first). Each product counts as one listing makeover: 10 included with Hire Rocco, one a month with Rocco Listings, then $19 each.
 */
export function ImageStudio({ token, account, products, startWithLink = false }: { token: string; account: string; products: Product[]; startWithLink?: boolean }) {
  const LINK = "__link";
  const [pick, setPick] = useState(startWithLink ? LINK : products[0]?.sku ?? LINK);
  // Any Amazon product link (Dec 16): a preview for a product outside this account, e.g. a new brand's demo.
  const linkMode = pick === LINK;
  const [link, setLink] = useState("");
  const [linkSku, setLinkSku] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [manual, setManual] = useState<{ on: boolean; title: string; bullets: string; blocked?: boolean }>({ on: false, title: "", bullets: "" });
  const sku = linkMode ? linkSku : pick;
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
  useEffect(() => { if (sku) post({ op: "list", sku }).then((r) => r.ok && setItems(r.items ?? [])); else setItems([]); if (!linkMode) { setConcepts([]); setPhotos([]); setRefs([]); } }, [sku]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setConcepts([]); setPhotos([]); setRefs([]); setErr(""); }, [pick]);
  // A plan belongs to its kind: switching Listing ↔ A+ clears it so nothing is made from the wrong plan.
  useEffect(() => { setConcepts([]); setAplus({ step: "idle" }); }, [kind]);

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

  // Your own product by link (Dec 21): paste its Amazon link or ASIN and the studio picks that product, so it can go live.
  const [ownLink, setOwnLink] = useState("");
  const [ownLinkMsg, setOwnLinkMsg] = useState("");
  function pasteOwn(v: string) {
    setOwnLink(v);
    const t = v.trim();
    if (!t) { setOwnLinkMsg(""); return; }
    const asin = asinFromLink(t)?.asin ?? (/^[A-Z0-9]{10}$/i.test(t) ? t.toUpperCase() : "");
    if (!asin) { setOwnLinkMsg(""); return; }
    const hit = products.find((p) => p.asin?.toUpperCase() === asin);
    if (hit) { setPick(hit.sku); setOwnLinkMsg(`Found it: ${hit.title.slice(0, 60)}. Plan its images below.`); }
    else setOwnLinkMsg(`${asin} isn't in this account. Use "Any Amazon link" for a preview, or connect the account that sells it.`);
  }
  const [site, setSite] = useState("");
  const [what, setWhat] = useState("");
  const [writing, setWriting] = useState(false);
  const [copy, setCopy] = useState<{ titles: { style: string; text: string }[]; bullets: string[]; searchTerms: string; searches: string[]; missing: string[] } | null>(null);
  async function writeCopy() {
    setWriting(true); setErr("");
    const r = await post({ op: "write_copy", what, photos, link, title: manual.title, bullets: manual.bullets });
    if (r.ok) { setCopy(r.copy); setManual((m) => ({ ...m, title: r.copy.titles[0]?.text ?? m.title, bullets: r.copy.bullets.join("\n") })); }
    else setErr(r.error ?? "Rocco couldn't write it.");
    setWriting(false);
  }
  async function plan() {
    setBusy(true); setErr(""); setConcepts([]);
    setSite("");
    const r = linkMode
      ? await post({ op: "link_plan", link, kind, note, ...(manual.on ? { title: manual.title, bullets: manual.bullets } : {}) })
      : await post({ op: "plan", sku, kind, note });
    if (r.ok) {
      if (linkMode) { setLinkSku(r.sku); setLinkTitle(r.title ?? ""); }
      setConcepts(r.concepts);
      // Uploaded photos stay when the page gave none (typed-in product).
      const got: string[] = r.photos ?? [];
      setPhotos((p) => (got.length ? got : p)); setRefs((x) => (got.length ? got.slice(0, 1) : x));
    } else if (r.needManual) setManual((m) => ({ ...m, on: true, blocked: true }));
    else setErr(r.error ?? "Couldn't plan images.");
    if (r.site) setSite(r.site.error ? `⚠️ ${r.site.error}` : `✓ Planned from your brand page too: ${r.site.sections} sections${r.site.photos ? ` and ${r.site.photos} photos` : ""} read from ${r.site.url.replace(/^https:\/\//, "").slice(0, 60)}. Prices, offers and reviews from the page are left out (Amazon doesn't allow them on A+), and so is anything not true of this Amazon product.`);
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
  // "Put on my A+ page" (Praveen, Dec 8): the tap after seeing the images is the approval; it replaces the live A+.
  const [aplus, setAplus] = useState<{ step: "idle" | "confirm" | "busy" | "done" | "undone"; msg?: string }>({ step: "idle" });
  async function publishAplus() {
    setAplus({ step: "busy" }); setErr("");
    const parts = concepts.map((c) => ({ c, it: latest(c) })).filter((x) => x.it && x.it.status !== "failed").map(({ c, it }) => ({ id: it!.id, slot: c.slot, headline: c.headline ?? c.title, body: c.body ?? "", section: c.section }));
    const r = await post({ op: "aplus_publish", sku, parts });
    if (r.items) setItems((xs) => xs.map((x) => r.items.find((n: Creative) => n?.id === x.id) ?? x));
    setAplus(r.ok ? { step: "done", msg: `✓ Sent to Amazon as this product's A+ page. Amazon reviews it, usually within 7 days; ${r.replaced ? "your current A+ stays live until it's approved, then this replaces it." : "it goes live once approved."}` } : { step: "idle" });
    if (!r.ok) setErr(r.error ?? "Amazon didn't take the A+ page. Nothing was changed.");
  }
  async function undoAplus() {
    setAplus({ step: "busy" });
    const r = await post({ op: "aplus_undo", sku });
    setAplus(r.ok ? { step: "undone", msg: "↩ Your previous A+ page is linked back and sent to Amazon again." } : { step: "done", msg: r.error ?? "Undo didn't go through. Try again." });
  }
  const keyOf = (c: Concept) => `${c.slot}|${c.title}`;
  // The newest image made from a concept (items are newest first).
  const latest = (c: Concept) => items.find((it) => it.concept.slot === c.slot && it.concept.title === c.title);

  const product = products.find((p) => p.sku === sku);
  const inPlan = new Set(concepts.map((c) => latest(c)?.id).filter(Boolean));
  const earlier = items.filter((it) => !inPlan.has(it.id));
  const readyListing = concepts.filter((c) => { const it = latest(c); return it && kind === "listing" && it.status === "ready"; }).length;
  const left = concepts.filter((c) => { const it = latest(c); return !it || it.status === "failed"; }).length;
  const isReady = (slot: string) => { const c = concepts.find((x) => x.slot === slot); const it = c && latest(c); return !!it && it.status !== "failed" && it.images.length > 0; };
  const aplusReady = kind === "aplus" && isReady("banner") && ["feature1", "feature2", "feature3"].every(isReady) && (["step1", "step2", "step3", "step4"].every(isReady) || !["step1", "step2", "step3", "step4"].some(isReady));
  return (
    <div className="is">
      <section className="is-pick">
        <div className="is-kind is-src" role="radiogroup" aria-label="Which product">
          <button role="radio" aria-checked={!linkMode} className={!linkMode ? "on" : ""} disabled={!products.length} onClick={() => setPick(products[0]?.sku ?? LINK)}>Your products <small>{products.length ? `${products.length} in this account` : "none yet"}</small></button>
          <button role="radio" aria-checked={linkMode} className={linkMode ? "on" : ""} onClick={() => setPick(LINK)}>🔗 Any Amazon link <small>paste a product link · preview only</small></button>
        </div>
        {!linkMode && (
          <>
            <label>Product
              <select value={pick} onChange={(e) => { setPick(e.target.value); setOwnLink(""); }}>{products.map((p) => <option key={p.sku} value={p.sku}>{p.title.slice(0, 70)} · {p.sku}</option>)}</select>
            </label>
            <label className="is-own-link"><span>or paste its Amazon link</span>
              <input value={ownLink} onChange={(e) => pasteOwn(e.target.value)} placeholder="https://www.amazon.com/dp/… or the ASIN" inputMode="url" />
            </label>
            {ownLinkMsg && <p className="fine" role="status">{ownLinkMsg}</p>}
          </>
        )}
        {linkMode && (
          <div className="is-link">
            <label><span>Amazon product link or ASIN {manual.on && <em>· optional for a new product</em>}</span>
              <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.amazon.com/dp/B0… or B0…" inputMode="url" />
            </label>
            <p className="fine">Rocco reads the product page (title, bullets, photos) and makes the images as a preview. Nothing is sent to any Amazon account. To put them live, connect that brand&apos;s Amazon account to Rocco.</p>
            {manual.on ? (
              <div className="is-manual">
                {manual.blocked && (
                  <p className="is-manual-why"><b>Amazon didn&apos;t open this page for Rocco.</b> Amazon sometimes shows a robot check to servers, so the photos and text didn&apos;t come through. Add 1 to 3 photos and Rocco writes the title and bullets for you.</p>
                )}
                <div className="is-manual-photos">
                  <span className="is-manual-lab">1. Product photos <em>· 1 to 3</em></span>
                  <div className="is-manual-row">
                    {photos.map((u) => <img key={u} src={u} alt="" />)}
                    <label className="is-addpic">{photos.length ? "+ Add another" : "+ Add photos"}<input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { Array.from(e.target.files ?? []).slice(0, 3).forEach((f) => upload(f)); e.target.value = ""; }} /></label>
                  </div>
                </div>
                <div className="is-write">
                  <span className="is-manual-lab">2. No listing yet? Rocco writes it <em>· title, 5 bullets, search terms</em></span>
                  <div className="is-write-row">
                    <input value={what} maxLength={600} placeholder="A few words, e.g. raspberry collagen gummies, 60 per jar, vegan" onChange={(e) => setWhat(e.target.value)} />
                    <button className="btn" disabled={writing || (!what.trim() && !photos.length)} onClick={writeCopy}>{writing ? "Writing…" : copy ? "Write again" : "✨ Write it for me"}</button>
                  </div>
                  {writing && <LoadingText className="is-plan-wait" steps={["Looking at your photos…", "Finding what shoppers search for…", "Writing three titles…", "Writing five bullets…"]} every={5000} />}
                  {copy && (
                    <div className="is-copy">
                      <span className="is-manual-lab">Pick a title</span>
                      {copy.titles.map((t) => (
                        <button key={t.style} className={`is-title-opt${manual.title === t.text ? " on" : ""}`} onClick={() => setManual((m) => ({ ...m, title: t.text }))}>
                          <small>{t.style === "search" ? "Most searches" : t.style === "clear" ? "Clearest" : "Bold"} · {t.text.length} chars</small>{t.text}
                        </button>
                      ))}
                      {copy.searches.length > 0 && <p className="fine">Written for: {copy.searches.join(" · ")}</p>}
                      {copy.searchTerms && <p className="fine"><b>Backend search terms</b> (Seller Central → Keywords): <span className="is-terms">{copy.searchTerms}</span> <button className="linkbtn" onClick={() => navigator.clipboard?.writeText(copy.searchTerms)}>Copy</button></p>}
                      {copy.missing.length > 0 && <p className="fine">Make it stronger: {copy.missing.join(" ")} Add the answer above and write again.</p>}
                    </div>
                  )}
                </div>
                <label>3. Product title<input value={manual.title} maxLength={500} placeholder="Copy it from the Amazon page, or let Rocco write it" onChange={(e) => setManual((m) => ({ ...m, title: e.target.value }))} /></label>
                <label><span>Bullets <em>· one per line</em></span><textarea rows={6} value={manual.bullets} placeholder="Copy the &quot;About this item&quot; bullets, or let Rocco write them" onChange={(e) => setManual((m) => ({ ...m, bullets: e.target.value }))} /></label>
                {copy && <button className="linkbtn" onClick={() => navigator.clipboard?.writeText(`${manual.title}\n\n${manual.bullets}`)}>Copy title and bullets</button>}
              </div>
            ) : <button className="linkbtn" onClick={() => setManual((m) => ({ ...m, on: true }))}>New product, no Amazon page yet? Add photos and Rocco writes the title and bullets</button>}
          </div>
        )}
        <div className="is-kind" role="radiogroup" aria-label="What to make">
          <button role="radio" aria-checked={kind === "listing"} className={kind === "listing" ? "on" : ""} onClick={() => setKind("listing")}>Listing images <small>slots 2–7, square</small></button>
          <button role="radio" aria-checked={kind === "aplus"} className={kind === "aplus" ? "on" : ""} onClick={() => setKind("aplus")}>A+ images <small>a full page: 10 images, 5 sections</small></button>
        </div>
        <label>Anything Rocco should know? <em>(optional)</em>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. paste your brand page link to match its look, or: our buyers are new runners, keep it bright" />
        </label>
        <button className="btn" disabled={busy || (linkMode ? (!link.trim() && !(manual.on && manual.title.trim())) || (manual.on && (!manual.title.trim() || (!!manual.blocked && !photos.length))) : !sku)} onClick={plan}>{busy ? "Planning…" : concepts.length ? "Plan again" : "Plan my images"}</button>
        {busy && <LoadingText className="is-plan-wait" steps={[linkMode ? "Reading the product page…" : "Reading this listing from Amazon…", "Finding the searches that sell this product…", "Picking what each image has to prove…", "Writing a brief for every image…", "Almost there…"]} every={6000} />}
        <p className="fine">Rocco keeps your main white-background image. Every new image starts from your real product photo, so the product stays exactly as it is. Amazon's image rules are built in: no badges, prices, reviews or claims your listing doesn't make.</p>
      </section>

      {credits && <p className="fine is-credits">Listing makeovers: <b>{credits.left} of {credits.total} left</b>. One product = one makeover, however many images you make for it.{credits.left === 0 && credits.buyUrl ? <> <a className="btn small" href={credits.buyUrl}>Add a makeover · ${credits.priceUsd ?? 19}</a></> : null}</p>}
      {err && <p className="err">{err}</p>}
      {site && <p className={site.startsWith("✓") ? "fine is-site" : "err"}>{site}</p>}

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
            {linkMode && <span className="fine">Preview only · download what you like</span>}
            {!linkMode && aplusReady && aplus.step === "idle" && <button className="btn ghost" onClick={() => setAplus({ step: "confirm" })}>Put on my A+ page</button>}
            {!linkMode && readyListing > 0 && <button className="btn ghost" disabled={!!placing && !placing.startsWith("✓")} onClick={placeAll}>Put {readyListing === 1 ? "it" : `all ${readyListing}`} on my listing</button>}
          </div>
          {placing && <p className={placing.startsWith("✓") ? "ok" : "fine"}>{placing}</p>}
          {aplus.step === "confirm" && <div className="is-confirm"><p>This replaces the A+ page on this product with the one below. Amazon checks it first and reviews it (usually within 7 days). Undo puts your current A+ back.</p><button className="btn" onClick={publishAplus}>Yes, put it on my A+ page</button><button className="linkbtn" onClick={() => setAplus({ step: "idle" })}>Not yet</button></div>}
          {aplus.step === "busy" && <LoadingText className="is-plan-wait" steps={["Sending each image to Amazon's A+ library…", "Cropping each one to its A+ section…", "Amazon is checking the page…", "Creating the A+ page on this product…", "Submitting it for Amazon's review…"]} every={8000} />}
          {(aplus.step === "done" || aplus.step === "undone") && <p className={aplus.msg?.startsWith("✓") || aplus.msg?.startsWith("↩") ? "ok" : "err"}>{aplus.msg} {aplus.step === "done" && aplus.msg?.startsWith("✓") && <button className="linkbtn" onClick={undoAplus}>Undo</button>}</p>}
        </div>
      )}

      {concepts.length > 0 && (
        <ol className="is-concepts">
          {concepts.map((c, i) => <ConceptCard key={`${c.slot}-${i}`} c={c} kind={kind} item={latest(c)} making={making.includes(keyOf(c))} canRender={refs.length > 0} token={token} account={account} onChange={(nc) => setConcepts((cs) => cs.map((x, k) => (k === i ? nc : x)))} onRender={() => render(c)} onUpdate={(n) => setItems((xs) => xs.map((x) => (x.id === n.id ? n : x)))} />)}
        </ol>
      )}

      {kind === "aplus" && concepts.length > 0 && <AplusPreview concepts={concepts} latest={latest} />}

      {sku && (items.some((x) => x.status !== "failed" && x.images.length) || copy) && (
        <ShareBox post={post} sku={sku} name={(linkMode ? linkTitle || manual.title : product?.title) || sku}
          title={manual.title || product?.title || linkTitle} bullets={manual.bullets} searchTerms={copy?.searchTerms ?? ""}
          files={items.filter((x) => x.status !== "failed").flatMap((x) => x.images.map((u, i) => ({ url: u, name: `${x.kind === "aplus" ? "aplus" : "image"}-${x.concept.slot}-${x.concept.title}${i ? `-${i + 1}` : ""}` })))} />
      )}

      {earlier.length > 0 && (
        <section className="is-made">
          <h3>{concepts.length ? "Earlier images" : "Images"} for {product?.title.slice(0, 60) ?? (linkTitle.slice(0, 60) || sku)}</h3>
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
      <div className="is-c-h"><span className="is-slot">{kind === "listing" ? `Image ${c.slot}` : APLUS_LABEL[c.slot] ?? c.slot}</span><b>{c.title}</b><small>{c.aspect}</small></div>
      {making ? <div className="is-wait" style={{ aspectRatio: c.aspect.replace(":", " / ") }}>Making it… about a minute</div>
        : has ? <Made it={item!} token={token} account={account} onUpdate={onUpdate} />
        : <p>{c.why}</p>}
      {item?.status === "failed" && !making && <p className="err">{item.error ?? "It didn't work. Try again or edit the brief."}</p>}
      {kind === "aplus" && (
        <div className="is-copy">
          {(c.slot === "feature1" || c.slot === "step1") && <label>Section headline<input value={c.section ?? ""} maxLength={100} onChange={(e) => onChange({ ...c, section: e.target.value })} /></label>}
          <label>Headline<input value={c.headline ?? ""} maxLength={150} onChange={(e) => onChange({ ...c, headline: e.target.value })} /></label>
          <label>Text<textarea rows={2} value={c.body ?? ""} maxLength={1000} onChange={(e) => onChange({ ...c, body: e.target.value })} /></label>
        </div>
      )}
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
            <a className="btn ghost small" href={fileLink(u, `${it.sku}-${it.kind === "aplus" ? "aplus" : "image"}-${it.concept.slot}-${i + 1}`)} download>Download</a>
            {it.kind === "listing" && it.status !== "used" && !it.sku.startsWith("link-") && (
              <>
                <select value={slot} onChange={(e) => setSlot(Number(e.target.value))} aria-label="Image slot">{[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>Image {n}</option>)}</select>
                <button className="btn small" disabled={busy} onClick={() => use(u)}>{busy ? "Checking with Amazon…" : "Put on my listing"}</button>
              </>
            )}
            {it.status === "used" && it.usedUrl === u && <span className="ok">✓ On the listing as image {it.usedSlot}</span>}
          </div>
        </div>
      ))}
      {it.kind === "aplus" && it.status === "ready" && !it.sku.startsWith("link-") && <p className="fine">Add it in Seller Central → Advertising → A+ Content Manager.</p>}
      {msg && <p className={msg.startsWith("✓") ? "ok" : "err"}>{msg}</p>}
    </div>
  );
}

const APLUS_LABEL: Record<string, string> = { banner: "Banner", feature1: "Feature 1", feature2: "Feature 2", feature3: "Feature 3", step1: "Step 1", step2: "Step 2", step3: "Step 3", step4: "Step 4", story: "Side image", story2: "Side image 2" };

/** The A+ page as shoppers will see it: banner, three features, four steps, two side images (image left, then right). */
function AplusPreview({ concepts, latest }: { concepts: Concept[]; latest: (c: Concept) => Creative | undefined }) {
  const by = (slot: string) => concepts.find((c) => c.slot === slot);
  const pic = (c?: Concept) => { const it = c && latest(c); return it && it.status !== "failed" ? it.images[0] : undefined; };
  const Img = ({ c, ratio }: { c?: Concept; ratio: string }) => { const u = pic(c); return u ? <img src={u} alt="" style={{ aspectRatio: ratio }} /> : <div className="ap-ph" style={{ aspectRatio: ratio }}>Not made yet</div>; };
  const hero = by("banner"), feats = ["feature1", "feature2", "feature3"].map(by), steps = ["step1", "step2", "step3", "step4"].map(by);
  return (
    <section className="ap">
      <h3>Your A+ page <small>as shoppers see it, under the listing</small></h3>
      <div className="ap-page">
        {hero && <div className="ap-hero"><Img c={hero} ratio="970 / 600" /><h4>{hero.headline}</h4>{hero.body && <p>{hero.body}</p>}</div>}
        {feats.every(Boolean) && <div className="ap-three"><h4>{feats[0]!.section || feats[0]!.headline}</h4><div>{feats.map((f) => <div key={f!.slot}><Img c={f} ratio="1 / 1" /><b>{f!.headline}</b><p>{f!.body}</p></div>)}</div></div>}
        {steps.every(Boolean) && <div className="ap-three ap-four"><h4>{steps[0]!.section || steps[0]!.headline}</h4><div>{steps.map((f) => <div key={f!.slot}><Img c={f} ratio="1 / 1" /><b>{f!.headline}</b><p>{f!.body}</p></div>)}</div></div>}
        {(["story", "story2"] as const).map((k) => { const c = by(k); return c ? <div key={k} className={`ap-side${k === "story2" ? " ap-right" : ""}`}><Img c={c} ratio="1 / 1" /><div><b>{c.headline}</b><p>{c.body}</p></div></div> : null; })}
      </div>
    </section>
  );
}

type ReviewLite = { key: string; url: string; comments: { id: string; at: string; name: string; target: string; text: string }[]; items: string[] };
function ShareBox({ post, sku, name, title, bullets, searchTerms, files }: { post: (b: Record<string, unknown>) => Promise<any>; sku: string; name: string; title: string; bullets: string; searchTerms: string; files: { url: string; name: string }[] }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const [r, setR] = useState<ReviewLite | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { setR(null); setMsg(""); post({ op: "review_get", sku }).then((x) => x.ok && x.review && setR(x.review)); }, [sku]); // eslint-disable-line react-hooks/exhaustive-deps
  async function share() {
    setBusy(true); setMsg("");
    const x = await post({ op: "share", sku, name, title, bullets, searchTerms });
    if (x.ok) { setR(x.review); navigator.clipboard?.writeText(x.review.url).then(() => setMsg("✓ Link copied. Send it to your team."), () => {}); } else setMsg(x.error ?? "Couldn't make the link.");
    setBusy(false);
  }
  const label = (t: string) => (t === "title" ? "Title" : t === "bullets" ? "Bullets" : t === "terms" ? "Search terms" : t === "general" ? "Overall" : `Image ${(r?.items.indexOf(t) ?? -1) + 1}`);
  return (
    <section className="is-share">
      <div className="is-share-h">
        <div><b>Share with your team</b><small>One link with the title, bullets, search terms and every image. They can download it all and leave comments; you see them here.</small></div>
        <div className="is-bar-act">
          <DownloadAll files={files} zipName={`${sku}-images`} label="Download all images" className="btn ghost" />
          <button className="btn" disabled={busy} onClick={share}>{busy ? "Making the link…" : r ? "Update the shared page" : "Get a review link"}</button>
        </div>
      </div>
      {r && (
        <div className="is-share-link">
          <input readOnly value={r.url} onFocus={(e) => e.target.select()} />
          <button className="btn ghost small" onClick={() => navigator.clipboard?.writeText(r.url).then(() => setMsg("✓ Link copied."), () => {})}>Copy link</button>
          <a className="btn ghost small" href={r.url} target="_blank" rel="noreferrer">Open</a>
        </div>
      )}
      {msg && <p className={msg.startsWith("✓") ? "ok" : "err"}>{msg}</p>}
      {r && <p className="fine">Changed the copy or made new images? Tap &quot;Update the shared page&quot;: same link, comments stay.</p>}
      {r && r.comments.length > 0 && (
        <div className="is-comments">
          <b>{r.comments.length} comment{r.comments.length === 1 ? "" : "s"} from your team</b>
          <button className="linkbtn" onClick={() => post({ op: "review_get", sku }).then((x) => x.ok && x.review && setR(x.review))}>Refresh</button>
          <ul>{[...r.comments].reverse().map((c) => <li key={c.id}><span className="is-c-tag">{label(c.target)}</span> <b>{c.name}</b> <small>{new Date(c.at).toLocaleString()}</small><p>{c.text}</p></li>)}</ul>
        </div>
      )}
    </section>
  );
}
