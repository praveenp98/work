"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

async function call(body: Record<string, unknown>) {
  return fetch("/api/w/launch-kit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "Couldn't reach Rocco. Try again." }));
}

/** Delete a kit (asks first). */
export function DeleteKit({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="linkbtn" disabled={busy} onClick={async () => {
      if (!window.confirm("Delete this launch kit? Images stay in the image studio.")) return;
      setBusy(true);
      const r = await call({ t: token, op: "delete", id });
      setBusy(false);
      if (r.ok) { router.push(`/w/${token}/launch-kit`); router.refresh(); } else window.alert(r.error ?? "Couldn't delete.");
    }}>Delete kit</button>
  );
}

/** "This is my product": link the kit to the live listing Rocco matched (or unlink it). */
export function LinkKit({ token, id, account, sku, label, unlink }: { token: string; id: string; account?: string; sku?: string; label: string; unlink?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span>
      <button type="button" className={unlink ? "linkbtn" : "btn small"} disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const r = await call(unlink ? { t: token, op: "unlink", id } : { t: token, op: "link", id, account, sku });
        setBusy(false);
        if (r.ok) router.refresh(); else setErr(r.error ?? "Couldn't save.");
      }}>{busy ? "Saving…" : label}</button>
      {err && <span className="lk-err" role="alert"> {err}</span>}
    </span>
  );
}
