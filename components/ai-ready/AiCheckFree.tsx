"use client";
import "@/app/ai-ready.css";
import { useState } from "react";
import { AuditButton } from "@/components/home/AuditButton";
import type { AiReady } from "@/lib/ai-ready";
import { track } from "@/lib/analytics";
import { AiResult } from "./AiResult";
import { Waiting } from "@/components/Waiting";

/** The free AI shopping check (/tools/ai-shopping-check → /api/free/ai-check). Nothing is saved. */
export function AiCheckFree({ google }: { google?: boolean }) {
  const [link, setLink] = useState("");
  const [comp, setComp] = useState("");
  const [showComp, setShowComp] = useState(false);
  const [manual, setManual] = useState(false);
  const [title, setTitle] = useState("");
  const [bullets, setBullets] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [r, setR] = useState<AiReady | null>(null);
  const [oBusy, setOBusy] = useState(false);
  const [oErr, setOErr] = useState("");

  const post = (body: object) => fetch("/api/free/ai-check", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify(body) })
    .then((x) => x.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));

  async function check(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true); setErr(""); setNote(""); track("ai_check_started", { manual });
    const d = await post({ op: "check", link, competitor: showComp ? comp : "", ...(manual ? { title, bullets } : {}) });
    setBusy(false);
    if (!d.ok) { setErr(d.error ?? "Try again."); if (d.manual) setManual(true); return; }
    setR(d.result); setNote(d.competitorNote ?? "");
    track("ai_check_done", { answered: d.result.score.answered, total: d.result.score.total });
  }

  async function outside() {
    if (!r?.brand) return;
    setOBusy(true); setOErr("");
    const d = await post({ op: "outside", brand: r.brand, prompts: r.prompts });
    setOBusy(false);
    if (!d.ok) { setOErr(d.error ?? "Try again."); return; }
    setR({ ...r, outside: d.outside });
  }

  const open = r ? r.score.half + r.score.missing : 0;
  return (
    <div className="ar-tool">
      <form className="ar-form" onSubmit={check}>
        <label className="ar-label" htmlFor="ar-link">Your product on Amazon</label>
        <div className="ar-input">
          <input id="ar-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="amazon.com/…/dp/B0… or the ASIN" autoComplete="off" spellCheck={false} />
          <button className="btn" disabled={busy || (!link.trim() && !title.trim())}>{busy ? "Checking…" : "Check my listing"}</button>
        </div>
        {!showComp ? <button type="button" className="linkbtn ar-more" onClick={() => setShowComp(true)}>Compare with a competitor</button> : (
          <div className="ar-sub">
            <label className="ar-label" htmlFor="ar-comp">A competitor&apos;s product link (optional)</label>
            <input id="ar-comp" value={comp} onChange={(e) => setComp(e.target.value)} placeholder="amazon.com/…/dp/B0…" autoComplete="off" spellCheck={false} />
          </div>
        )}
        {manual && (
          <div className="ar-sub">
            <p className="fine">Paste your listing text and Rocco checks that instead.</p>
            <label className="ar-label" htmlFor="ar-title">Title</label>
            <input id="ar-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <label className="ar-label" htmlFor="ar-bullets">Bullets, one per line</label>
            <textarea id="ar-bullets" rows={6} value={bullets} onChange={(e) => setBullets(e.target.value)} />
          </div>
        )}
        {/* app/api/free/ai-check: one public page read (lib/amazon-page.ts), one Claude call (lib/ai-ready.ts), and with a
            competitor a second page read + a Claude coverage call. */}
        <Waiting active={busy} title="Checking your listing" total={showComp && comp.trim() ? 80 : 60} steps={[
          { at: 0, text: manual ? "Reading the title and bullets you pasted" : "Reading your public product page on Amazon" },
          { at: 4, text: "Rocco writes the 20 questions shoppers ask about this product" },
          { at: 22, text: "Looking for each answer in your listing, word for word" },
          { at: 42, text: "Writing a fix for every question your listing misses" },
          ...(showComp && comp.trim() ? [{ at: 58, text: "Reading the competitor's page and checking the same 20 questions" }] : []),
        ]} />
        {err && <p className="err" role="status">{err}</p>}
        <p className="fine">Free, no login, 3 checks a day. Rocco reads the one public product page and keeps nothing.</p>
      </form>
      {note && <p className="fine">{note}</p>}
      {r && (
        <AiResult r={r} onOutside={outside} outsideBusy={oBusy} outsideErr={oErr} cta={
          <>
            <p><b>Fix all {open}:</b> connect your Amazon free and Rocco checks every product with the searches your shoppers really typed, writes the answers, and puts them live after your yes, with Undo.</p>
            <AuditButton google={google} label={`Fix all ${open}`} className="btn" />
          </>
        } />
      )}
    </div>
  );
}
