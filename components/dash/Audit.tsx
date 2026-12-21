"use client";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { RoccoHead } from "@/components/Rocco";
import { Waiting } from "@/components/Waiting";

/**
 * Free first look (lib/free-audit.ts): connect Amazon through DataDoe, see everything, pay at the first approval.
 *  - AuditStart: the primary card for a signed-in team with no plan yet ("Connect your Amazon · free").
 *  - AuditBanner: on the dashboard while on the first look: what this is, and how the first approval works.
 */
export function AuditStart({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="rc-card rc-audit">
      <div className="rc-av"><svg width="56" height="46" viewBox="15 5 170 140" aria-hidden><RoccoHead mood="smirk" id="rca" /></svg></div>
      <h1>Connect your Amazon. See everything, free.</h1>
      <p className="rc-sub">I read your whole account and lay it out: every job I&apos;d do today, your account history, profit per product and my plan. You pay only when you approve the first change.</p>
      <ol className="rc-steps">
        <li><b>Connect</b><span>Seller Central + Amazon Ads, 2 minutes</span></li>
        <li><b>See everything</b><span>jobs, history, profit, plan</span></li>
        <li><b>Pay at your first approval</b><span>14-day money-back guarantee</span></li>
      </ol>
      <button className="btn rc-btn" disabled={busy} data-track="audit_started" onClick={async () => {
        setBusy(true); setErr(""); track("audit_clicked", { method: "dashboard" });
        const d = (await fetch("/api/w/audit", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ t: token }) }).then((r) => r.json()).catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (d?.ok) { window.location.reload(); return; }
        setBusy(false); setErr(d?.error ?? "Couldn't start your free look. Try again.");
      }}>{busy ? "One moment…" : "Connect your Amazon · free →"}</button>
      {/* app/api/w/audit marks the free look (one save), then the page reloads into the connect step. */}
      <Waiting active={busy} title="Starting your free look" total={5} steps={[{ at: 0, text: "Setting up your free, read-only look" }, { at: 2, text: "Opening the Amazon connect step" }]} />
      {err && <p className="err" role="status">{err}</p>}
      <p className="fine">🔒 Secure connection through DataDoe, an Amazon-approved data partner. Read-only until you approve: nothing changes in Amazon.</p>
    </div>
  );
}

/** name: the plan the button starts (Rocco Reseller for a look started from /reseller); default Hire Rocco. */
export function AuditBanner({ url, active, daysLeft, name }: { url: string; active: boolean; daysLeft: number; name?: string }) {
  return (
    <div className="rd-offer rd-audit" role="note">
      <div>
        <b>Your free look: everything I see in your account, and what I&apos;d do.</b>
        <span>{active ? `Read-only: nothing changes in Amazon. Approve any job and ${name ?? "Rocco"} starts (14-day money-back guarantee). ${daysLeft} day${daysLeft === 1 ? "" : "s"} left on this free look.` : "Your free look has ended: this view stays, but I've stopped reading new data. Start to keep the daily checks."}</span>
      </div>
      <a className="btn" href={url} onClick={() => track("audit_hire_clicked", { from: "banner", ...(name ? { tier: "reseller" } : {}) })}>{name ? `Start ${name}` : "Hire Rocco"}</a>
    </div>
  );
}
