"use client";
import { useState } from "react";

/** A block of text with a Copy button (setup instructions). */
export function CopyBlock({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { setDone(false); }
  }
  return (
    <div className="lg-copy">
      <button type="button" className="btn small lg-copy-btn" onClick={copy}>{done ? "Copied ✓" : label}</button>
      <pre tabIndex={0}>{text}</pre>
    </div>
  );
}
