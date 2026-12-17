"use client";
import { useState } from "react";
import type { KeywordWatch } from "@/lib/rules/keyword-watch";
import { KeywordWatchList } from "./ProChecks";

const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000)); return m < 2 ? "just now" : m < 90 ? `${m} min ago` : m < 36 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/** Keyword watch on the dashboard: the newest check (weekly or on demand) + "Check my keywords now" (read only). */
export function KeywordWatchCard({ token, account, initial }: { token: string; account: string; initial?: { at: string; view: KeywordWatch } }) {
  const [w, setW] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function check() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/w/keywords", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) setErr(j.error ?? "Couldn't check right now. Try again in a minute.");
      else { setW({ at: j.at, view: j.view }); if (!j.view?.rows?.length) setErr(j.errors?.length ? "Amazon didn't send keyword data this time. Try again in a few minutes." : "No keyword data yet: this account needs ad keywords with impressions, or Search Query Performance switched on in DataDoe."); }
    } catch { setErr("Couldn't check right now. Try again in a minute."); }
    setBusy(false);
  }
  const has = !!w?.view.rows.length;
  return (
    <section className="rd-card rd-kw">
      <h3>Keyword watch</h3>
      <p className="fine">{has ? `Are you winning more of each top search, or slipping? Checked ${ago(w!.at)}.` : "For your top searches: winning more of each one, or slipping, with one next step. Amazon gives no organic rank number, so this is your share of each search."}</p>
      {has && <KeywordWatchList w={w!.view} />}
      <button className="btn small" onClick={check} disabled={busy}>{busy ? "Reading your keywords… (up to a minute)" : has ? "Check again" : "Check my keywords now"}</button>
      {err && <p className="fine">{err}</p>}
      <p className="fine">Read only. Nothing in Amazon changes.</p>
    </section>
  );
}
