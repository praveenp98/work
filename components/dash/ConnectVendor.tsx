"use client";
import { useState } from "react";

/** Connect a Vendor Central (1P) account through DataDoe (tenant type VENDOR). Same flow as Seller Central. */
export function ConnectVendor({ token, again = false }: { token: string; again?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <p>
      <button className={again ? "linkbtn" : "btn"} disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const d = (await fetch("/api/w/amazon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, vendor: true }) }).then((r) => r.json()).catch(() => null)) as { url?: string; error?: string } | null;
        if (d?.url) window.location.href = d.url; else { setBusy(false); setErr(d?.error ?? "Try again in a minute."); }
      }}>{busy ? "Opening Amazon…" : again ? "+ Connect another Vendor Central account" : "Connect Vendor Central"}</button>
      {err && <span className="fine err"> {err}</span>}
    </p>
  );
}
