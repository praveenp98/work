"use client";

import { useEffect, useState } from "react";

/**
 * What Rocco is doing while a button waits (shared by every slow action on the site).
 * steps: what really happens, in order, each with the second it usually starts at (from the route's own timing).
 * Shows the step in progress, the ones done, the time so far and the usual total, so nobody wonders if it froze.
 * Past the last step's usual time it says so plainly instead of pretending.
 */
export interface WaitStep { at: number; text: string }

export function Waiting({ active, steps, total, title, lateText }: { active: boolean; steps: WaitStep[]; total?: number; title?: string; lateText?: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) { setT(0); return; }
    const start = Date.now();
    const id = setInterval(() => setT(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, [active]);
  if (!active || !steps.length) return null;
  const end = total ?? Math.max(10, steps[steps.length - 1].at * 1.5);
  let cur = 0;
  steps.forEach((s, i) => { if (t >= s.at) cur = i; });
  const late = t > end;
  const pct = Math.min(96, Math.round((t / end) * 100));
  const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  return (
    <div className="wt" role="status" aria-live="polite">
      <div className="wt-top">
        <b>{title ?? "Working on it"}</b>
        <span>{mmss(t)} <small>of about {mmss(Math.round(end))}</small></span>
      </div>
      <div className="wt-bar" aria-hidden><i style={{ width: `${pct}%` }} /></div>
      <ol className="wt-steps">
        {steps.map((s, i) => (
          <li key={i} className={i < cur ? "done" : i === cur ? "now" : ""}>{s.text}</li>
        ))}
      </ol>
      {late && <p className="wt-late">{lateText ?? "Slower than usual today. Keep this page open: it finishes on its own and shows the result here."}</p>}
    </div>
  );
}
