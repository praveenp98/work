"use client";
import { useState } from "react";
import { track } from "@/lib/track";

export function CopyPrompt({ text, slug, label = "Copy the prompt" }: { text: string; slug: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("copied"); track("tool_result", { tool: `tactic:${slug}` }); setTimeout(() => setState("idle"), 1800); } catch { setState("failed"); }
  }
  return <button className="btn" onClick={copy}>{state === "copied" ? "Copied ✓" : state === "failed" ? "Select the text and copy it" : label}</button>;
}
