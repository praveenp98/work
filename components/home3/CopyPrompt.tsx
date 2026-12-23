"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";

/** One prompt with a copy button. `where` names the spot for analytics (hero, product id, footer). */
export function CopyPrompt({ text, where, note, className = "" }: { text: string; where: string; note?: string; className?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(text); } catch { /* old browsers: the text stays selectable */ }
    setDone(true); track("prompt_copied", { where });
    setTimeout(() => setDone(false), 1800);
  }
  return (
    <div className={`m3-prompt ${className}`}>
      <p className="m3-prompt-text">{text}</p>
      <div className="m3-prompt-foot">
        {note && <span>{note}</span>}
        <button type="button" className="m3-copy" onClick={copy} aria-live="polite">{done ? "Copied" : "Copy prompt"}</button>
      </div>
    </div>
  );
}
