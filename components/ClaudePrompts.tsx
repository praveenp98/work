"use client";
import { useState } from "react";
import type { ClaudePrompt } from "@/lib/claude-prompts";
import "@/app/prompts.css";

function Prompt({ p }: { p: ClaudePrompt }) {
  const [ok, setOk] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(p.text); setOk(true); setTimeout(() => setOk(false), 1400); } catch { /* clipboard blocked */ }
  };
  return (
    <li className="cp-card">
      <div className="cp-head">
        <b>{p.label}</b>
        <button className="btn small" onClick={copy} aria-label={`Copy the prompt: ${p.label}`}>{ok ? "Copied" : "Copy prompt"}</button>
      </div>
      <p className="cp-text">{p.text}</p>
      <p className="fine cp-needs">{p.needs === "rocco" ? "Needs the Rocco connector (step 1)." : "Needs the no-sign-in Rocco connector plus your other Amazon connector."} Uses <code>{p.tool}</code>.</p>
    </li>
  );
}

/** Copy-paste Claude prompts for a free check (replaces the report upload as the main path). */
export function ClaudePrompts({ prompts }: { prompts: ClaudePrompt[] }) {
  return <ul className="cp-list">{prompts.map((p) => <Prompt key={p.label} p={p} />)}</ul>;
}
