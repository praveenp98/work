"use client";
import { useState } from "react";
import { track } from "@/lib/track";

/** Paste the post you came from → its tactic opens. No email asked. */
export function UnlockBox() {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function open(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/tactics/unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ link }) }).catch(() => null);
    const r = (await res?.json().catch(() => null)) as { ok?: boolean; path?: string; error?: string } | null;
    if (r?.ok && r.path) { track("link_click", { link: "tactic_unlock" }); location.assign(r.path); return; }
    setError(r?.error ?? "That didn't go through. Try again.");
    setBusy(false);
  }
  return (
    <form className="tc-unlock" onSubmit={open}>
      <label htmlFor="tc-link">Paste the link you came from</label>
      <div className="tc-unlock-row">
        <input id="tc-link" type="text" inputMode="url" autoComplete="off" required placeholder="https://x.com/…" value={link} onChange={(e) => setLink(e.target.value)} aria-describedby="tc-note" />
        <button className="btn" disabled={busy}>{busy ? "Opening…" : "Open the tactic"}</button>
      </div>
      <p id="tc-note" className={error ? "tc-error" : "fine"} role={error ? "alert" : undefined}>{error || "The tactic from that post opens in full. Free, no email."}</p>
    </form>
  );
}
