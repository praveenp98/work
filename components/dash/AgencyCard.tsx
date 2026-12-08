"use client";
import { useState } from "react";

type Acct = { id: string; name: string; schedule?: { to: string[]; day: number } | null; portal: boolean };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const post = async (body: unknown) => (await fetch("/api/w/agency", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string; url?: string | null } | null;

/**
 * Agency tools (account page): white-label brand, a read-only portal link per client, the weekly client report email
 * (PDF attached), and a client invite link. Everything a client sees carries the agency's brand only.
 */
export function AgencyCard({ token, owner, emailOn, brand, accounts }: { token: string; owner: boolean; emailOn: boolean; brand: { name?: string; logoUrl?: string; color?: string }; accounts: Acct[] }) {
  const [wl, setWl] = useState({ name: brand.name ?? "", logoUrl: brand.logoUrl ?? "", color: brand.color ?? "#1f3a5f" });
  const [links, setLinks] = useState<Record<string, string>>({});
  const [sched, setSched] = useState<Record<string, { to: string; day: number }>>(Object.fromEntries(accounts.map((a) => [a.id, { to: a.schedule?.to.join(", ") ?? "", day: a.schedule?.day ?? 1 }])));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const say = (d: { ok?: boolean; error?: string } | null, ok: string) => setMsg(d?.ok ? { ok: true, text: ok } : { ok: false, text: d?.error ?? "Couldn't save. Try again." });

  return (
    <div className="acc-card ag">
      <h2>Agency: what your clients see</h2>
      <p className="fine">Client portals, weekly PDFs, report emails and invite pages carry your brand only.</p>

      {owner && (
        <form className="ag-row" onSubmit={async (e) => { e.preventDefault(); say(await post({ t: token, op: "white_label", ...wl }), "Saved. Your brand is on every client page and report."); }}>
          <label>Agency name <input className="input" maxLength={60} value={wl.name} onChange={(e) => setWl({ ...wl, name: e.target.value })} /></label>
          <label>Logo link (https) <input className="input" value={wl.logoUrl} placeholder="https://youragency.com/logo.png" onChange={(e) => setWl({ ...wl, logoUrl: e.target.value })} /></label>
          <label>Colour <input type="color" value={wl.color} onChange={(e) => setWl({ ...wl, color: e.target.value })} /></label>
          <button className="btn ghost small">Save brand</button>
        </form>
      )}

      <h3>Clients</h3>
      <ul className="ctl-list">{accounts.map((a) => (
        <li key={a.id} className="ag-acct">
          <b>{a.name}</b>
          <span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <button className="btn ghost small" onClick={async () => { const d = await post({ t: token, op: "portal", accountId: a.id }); if (d?.url) setLinks({ ...links, [a.id]: d.url }); say(d, "New portal link made. Older links for this client stop working."); }}>{a.portal ? "New portal link" : "Make portal link"}</button>
            {a.portal && <button className="btn ghost small" onClick={async () => { say(await post({ t: token, op: "portal", accountId: a.id, revoke: true }), "Portal link turned off."); setLinks({ ...links, [a.id]: "" }); }}>Turn off link</button>}
          </span>
          {links[a.id] && <input className="input" readOnly value={links[a.id]} onFocus={(e) => e.currentTarget.select()} />}
          <form className="ag-row" onSubmit={async (e) => { e.preventDefault(); const s = sched[a.id]; say(await post({ t: token, op: "schedule", accountId: a.id, to: s.to, day: s.day }), `Weekly report set for ${DAYS[s.day]}s.`); }}>
            <label>Weekly report to <input className="input" value={sched[a.id]?.to ?? ""} placeholder="client@brand.com" onChange={(e) => setSched({ ...sched, [a.id]: { ...sched[a.id], to: e.target.value } })} /></label>
            <label>On <select className="input" value={sched[a.id]?.day ?? 1} onChange={(e) => setSched({ ...sched, [a.id]: { ...sched[a.id], day: Number(e.target.value) } })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
            <button className="btn ghost small">Save</button>
            {a.schedule && <button type="button" className="btn ghost small" onClick={async () => say(await post({ t: token, op: "schedule", accountId: a.id, off: true }), "Weekly report stopped.")}>Stop</button>}
          </form>
        </li>
      ))}</ul>
      {!emailOn && <p className="fine">Weekly emails are saved but not sent yet: sending switches on when email is set up. The portal link and PDF work now.</p>}

      {owner && (
        <>
          <h3>Invite a client</h3>
          <p className="fine">Send this link to a client: they connect their own Amazon straight into your Rocco. It lasts 14 days; a new link turns off the old one.</p>
          <span className="row" style={{ gap: 6 }}>
            <button className="btn ghost small" onClick={async () => { const d = await post({ t: token, op: "invite" }); if (d?.url) setLinks({ ...links, invite: d.url }); say(d, "Invite link made."); }}>Make invite link</button>
            {links.invite && <button className="btn ghost small" onClick={async () => { say(await post({ t: token, op: "invite", revoke: true }), "Invite link turned off."); setLinks({ ...links, invite: "" }); }}>Turn off</button>}
          </span>
          {links.invite && <input className="input" readOnly value={links.invite} onFocus={(e) => e.currentTarget.select()} />}
        </>
      )}
      {msg && <p className={msg.ok ? "tm-ok" : "tm-err"} role="status">{msg.text}</p>}
    </div>
  );
}
