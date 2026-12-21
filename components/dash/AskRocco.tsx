"use client";
import { track } from "@/lib/analytics";
import { useState } from "react";
import { Waiting } from "@/components/Waiting";

/** "Ask Rocco": one question, one short answer from this account's own data. */
export function AskRocco({ token, brand, examples }: { token: string; brand: string; examples: string[] }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState<{ q: string; text: string; err?: boolean } | null>(null);
  async function ask(question: string) {
    track("ask_rocco");
    const text = question.trim();
    if (text.length < 2 || busy) return;
    setBusy(true);
    const d = (await fetch("/api/w/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, brand, q: text }) }).then((r) => r.json()).catch(() => null)) as { answer?: string; error?: string } | null;
    setBusy(false);
    setA(d?.answer ? { q: text, text: d.answer } : { q: text, text: d?.error ?? "Couldn't reach Rocco. Try again.", err: true });
    if (d?.answer) setQ("");
  }
  return (
    <section className="rd-card rd-ask">
      <h3>Ask Rocco</h3>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} placeholder="Why is ACoS up this week?" aria-label="Ask Rocco about your account" disabled={busy} />
        <button className="btn small" disabled={busy || q.trim().length < 2}>{busy ? "Asking…" : "Ask"}</button>
      </form>
      {!a && !busy && <div className="rd-ask-ex">{examples.map((x) => <button key={x} type="button" className="linkbtn" onClick={() => ask(x)}>{x}</button>)}</div>}
      {/* app/api/w/ask → lib/manager.ts askAccount: today's brief and change log from the database, then one short Claude answer. */}
      <Waiting active={busy} title="Rocco is answering" total={15} steps={[
        { at: 0, text: "Reading this account's numbers and today's jobs" },
        { at: 2, text: "Looking at past changes and how they did" },
        { at: 4, text: "Writing you a short, straight answer" },
      ]} />
      {a && !busy && <div className={`rd-ask-a${a.err ? " err" : ""}`} role="status"><small>{a.q}</small><p>{a.text}</p></div>}
    </section>
  );
}
