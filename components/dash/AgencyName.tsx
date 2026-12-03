"use client";
import { useState } from "react";

/** Rocco Agency (owner): the agency's name, printed as "Prepared by …" on each client's weekly report. */
export function AgencyName({ token, name: n0 }: { token: string; name: string }) {
  const [name, setName] = useState(n0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const d = (await fetch("/api/w/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, op: "agency_name", name }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string } | null;
    setBusy(false);
    setMsg(d?.ok ? { ok: true, text: "Saved. Client reports now say “Prepared by " + (name.trim() || "…") + "”." } : { ok: false, text: d?.error ?? "Couldn't save. Try again." });
  }
  return (
    <form className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }} onSubmit={save}>
      <label className="fine" htmlFor="agency-name">Agency name on client reports</label>
      <input id="agency-name" className="input" maxLength={80} value={name} placeholder="Your agency" onChange={(e) => setName(e.target.value)} style={{ minWidth: 0, flex: "1 1 180px" }} />
      <button className="btn ghost small" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      {msg && <p className={msg.ok ? "tm-ok" : "tm-err"} role="status" style={{ flexBasis: "100%", margin: 0 }}>{msg.text}</p>}
    </form>
  );
}
