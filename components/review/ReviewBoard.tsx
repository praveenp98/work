"use client";
import { useEffect, useState } from "react";
import { DownloadAll, fileLink } from "@/components/DownloadAll";

type C = { id: string; at: string; name: string; target: string; text: string };
type Img = { id: string; kind: string; slot: string; title: string; why: string; url: string; aspect: string; headline?: string; body?: string };

const APLUS: Record<string, string> = { banner: "A+ banner", feature1: "A+ feature 1", feature2: "A+ feature 2", feature3: "A+ feature 3", step1: "A+ step 1", step2: "A+ step 2", step3: "A+ step 3", step4: "A+ step 4", story: "A+ side image (left)", story2: "A+ side image (right)" };
const slotName = (i: Img) => (i.kind === "aplus" ? APLUS[i.slot] ?? `A+ ${i.slot}` : `Listing image ${i.slot}`);

/** The shared review page: everything for one product, downloadable, with a comment box on every part. */
export function ReviewBoard({ ws, reviewKey, name, updatedAt, copy, images, initialComments }: { ws: string; reviewKey: string; name: string; updatedAt: string; copy: { title: string; bullets: string[]; searchTerms: string }; images: Img[]; initialComments: C[] }) {
  const [comments, setComments] = useState<C[]>(initialComments);
  const [who, setWho] = useState("");
  useEffect(() => { try { setWho(localStorage.getItem("rocco-review-name") ?? ""); } catch {} }, []);
  const saveWho = (v: string) => { setWho(v); try { localStorage.setItem("rocco-review-name", v); } catch {} };
  const copyText = [copy.title, "", ...copy.bullets, ...(copy.searchTerms ? ["", `Search terms: ${copy.searchTerms}`] : [])].join("\n");
  const files = images.map((i) => ({ url: i.url, name: `${i.kind === "aplus" ? "aplus" : "image"}-${i.slot}-${i.title}` }));
  const p = { ws, reviewKey, who, comments, setComments };
  return (
    <main className="rv">
      <header className="rv-h">
        <small className="rv-eyebrow">Listing review · shared from Rocco</small>
        <h1>{name}</h1>
        <p className="rv-sub">Check the copy and images, download what you need, and leave a comment on anything that should change. Updated {new Date(updatedAt).toLocaleString()}.</p>
        <div className="rv-act">
          <DownloadAll files={files} zipName={`${name.slice(0, 40)}-images`} label="Download all images" className="btn" />
          {copy.title && <CopyBtn text={copyText} label="Copy title + bullets" />}
          <label className="rv-who">Your name <input value={who} maxLength={60} placeholder="so the team knows who said it" onChange={(e) => saveWho(e.target.value)} /></label>
        </div>
      </header>

      {copy.title && (
        <section className="rv-card">
          <div className="rv-card-h"><h2>Title</h2><small>{copy.title.length} characters · Amazon's limit is 200</small><CopyBtn text={copy.title} /></div>
          <p className="rv-title">{copy.title}</p>
          <Thread target="title" {...p} />
        </section>
      )}
      {copy.bullets.length > 0 && (
        <section className="rv-card">
          <div className="rv-card-h"><h2>Bullets</h2><small>{copy.bullets.length} of 5</small><CopyBtn text={copy.bullets.join("\n")} /></div>
          <ul className="rv-bullets">{copy.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
          <Thread target="bullets" {...p} />
        </section>
      )}
      {copy.searchTerms && (
        <section className="rv-card">
          <div className="rv-card-h"><h2>Backend search terms</h2><small>Seller Central → Edit listing → Keywords · shoppers never see these</small><CopyBtn text={copy.searchTerms} /></div>
          <p className="rv-terms">{copy.searchTerms}</p>
          <Thread target="terms" {...p} />
        </section>
      )}

      {images.length > 0 && <h2 className="rv-h2">Images <small>{images.length}</small></h2>}
      <div className="rv-grid">
        {images.map((i) => (
          <section key={i.id} className="rv-card rv-img">
            <div className="rv-card-h"><h2>{slotName(i)}</h2><small>{i.title}</small></div>
            <img src={i.url} alt={i.title} style={{ aspectRatio: i.aspect.replace(":", " / ") }} />
            {i.headline && <p className="rv-aplus"><b>{i.headline}</b>{i.body ? ` ${i.body}` : ""}</p>}
            <p className="rv-why">{i.why}</p>
            <a className="btn ghost small" href={fileLink(i.url, `${i.kind}-${i.slot}`)} download>Download</a>
            <Thread target={i.id} {...p} />
          </section>
        ))}
      </div>

      <section className="rv-card">
        <div className="rv-card-h"><h2>Overall notes</h2></div>
        <Thread target="general" {...p} open />
      </section>
      <p className="rv-foot">Made with <a href="/">Rocco</a>. Nothing on this page is on Amazon until the seller approves it.</p>
    </main>
  );
}

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button className="btn ghost small" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>{done ? "✓ Copied" : label}</button>;
}

function Thread({ target, ws, reviewKey, who, comments, setComments, open = false }: { target: string; ws: string; reviewKey: string; who: string; comments: C[]; setComments: (c: C[]) => void; open?: boolean }) {
  const mine = comments.filter((c) => c.target === target);
  const [show, setShow] = useState(open);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function send() {
    setBusy(true); setErr("");
    const r = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ws, key: reviewKey, name: who, target, text }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Network hiccup. Try again." }));
    if (r.ok) { setComments(r.comments); setText(""); } else setErr(r.error ?? "Couldn't send it.");
    setBusy(false);
  }
  return (
    <div className="rv-thread">
      {mine.map((c) => <div key={c.id} className="rv-c"><b>{c.name}</b> <small>{new Date(c.at).toLocaleString()}</small><p>{c.text}</p></div>)}
      {show ? (
        <div className="rv-new">
          <textarea rows={2} value={text} maxLength={2000} placeholder="What should change?" onChange={(e) => setText(e.target.value)} />
          <button className="btn small" disabled={busy || text.trim().length < 2} onClick={send}>{busy ? "Sending…" : "Comment"}</button>
          {err && <small className="err">{err}</small>}
        </div>
      ) : <button className="linkbtn" onClick={() => setShow(true)}>{mine.length ? "Reply" : "+ Comment"}</button>}
    </div>
  );
}
