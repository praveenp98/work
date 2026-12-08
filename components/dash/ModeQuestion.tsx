"use client";
import { useState } from "react";
import { MODES, MODE_DEFAULTS, type AccountMode } from "@/lib/modes";

/**
 * The one onboarding question: which describes you? Picks the first screen and today's job order (lib/modes.ts).
 * Shown until answered; also used to change it later (compact).
 */
export function ModeQuestion({ token, current, suggest, compact = false, accounts = [] }: { token: string; current?: AccountMode; suggest?: { mode: AccountMode; why: string } | null; compact?: boolean; accounts?: { id: string; name: string; mode?: AccountMode }[] }) {
  const [mode, setMode] = useState<AccountMode | undefined>(current);
  const [msg, setMsg] = useState("");
  async function pick(m: AccountMode) {
    setMode(m); setMsg("");
    const d = (await fetch("/api/w/mode", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, accountMode: m }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!d?.ok) { setMsg(d?.error ?? "Couldn't save. Try again."); return; }
    if (!compact) window.location.reload();
    else setMsg(`Saved: ${MODE_DEFAULTS[m].label} mode.`);
  }
  async function override(id: string, m: string) {
    const d = (await fetch("/api/w/mode", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, accountId: id, accountMode: m || null }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string } | null;
    setMsg(d?.ok ? "Saved." : d?.error ?? "Couldn't save. Try again.");
  }
  return (
    <section className={compact ? "mode-q compact" : "mode-q"} aria-label="Which describes you?">
      <h2>{compact ? "Mode" : "One question: which describes you?"}</h2>
      {!compact && <p className="fine">It picks what Rocco shows first. You can change it any time, and set it per account.</p>}
      <div className="mode-opts">
        {MODES.map((m) => (
          <button key={m} type="button" className={`mode-opt${mode === m ? " on" : ""}`} aria-pressed={mode === m} onClick={() => pick(m)}>
            <b>{MODE_DEFAULTS[m].answer}</b>
            <span className="fine">{MODE_DEFAULTS[m].focus}{suggest?.mode === m ? ` · suggested: ${suggest.why}` : ""}</span>
          </button>
        ))}
      </div>
      {compact && accounts.length > 1 && (
        <div className="mode-accts">
          <p className="fine">Per account (an agency can run a vendor client next to brand clients):</p>
          {accounts.map((a) => (
            <label key={a.id} className="row" style={{ gap: 8, alignItems: "center" }}>{a.name}
              <select className="input" defaultValue={a.mode ?? ""} onChange={(e) => override(a.id, e.target.value)}>
                <option value="">Same as the team</option>
                {MODES.map((m) => <option key={m} value={m}>{MODE_DEFAULTS[m].label}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      {msg && <p className={msg.startsWith("Saved") ? "tm-ok" : "tm-err"} role="status">{msg}</p>}
    </section>
  );
}
