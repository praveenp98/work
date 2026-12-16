"use client";
import { useState } from "react";
import { zipSync } from "fflate";

/** Public storage links download as a file with ?download=<name> (Supabase), instead of opening a tab. */
export const fileLink = (url: string, name: string) => (/\/storage\/v1\/object\/public\//.test(url) ? `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(name)}` : url);

/** Every image in one .zip, built in the browser (no server hop, nothing lost to a timeout). */
export function DownloadAll({ files, zipName, label = "Download all", className = "btn small" }: { files: { url: string; name: string }[]; zipName: string; label?: string; className?: string }) {
  const [busy, setBusy] = useState(""); 
  async function run() {
    setBusy("Getting images…");
    const out: Record<string, Uint8Array> = {};
    let n = 0, failed = 0;
    for (const f of files) {
      const r = await fetch(f.url, { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        const ext = (r.headers.get("content-type") ?? "").includes("jpeg") ? "jpg" : (r.headers.get("content-type") ?? "").includes("webp") ? "webp" : "png";
        let name = `${f.name.replace(/[^\w.-]+/g, "-")}.${ext}`;
        while (out[name]) name = name.replace(/(\.\w+)$/, "-2$1");
        out[name] = new Uint8Array(await r.arrayBuffer());
      } else failed++;
      setBusy(`Getting images… ${++n} of ${files.length}`);
    }
    if (!Object.keys(out).length) { setBusy("Couldn't get the images. Try again."); return; }
    const blob = new Blob([zipSync(out, { level: 0 }) as BlobPart], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${zipName.replace(/[^\w.-]+/g, "-")}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    setBusy(failed ? `Saved ${Object.keys(out).length}; ${failed} couldn't be fetched.` : "");
  }
  if (!files.length) return null;
  return (
    <span className="dl-all">
      <button className={className} disabled={!!busy && busy.startsWith("Getting")} onClick={run}>{busy.startsWith("Getting") ? busy : `${label} (${files.length}, .zip)`}</button>
      {busy && !busy.startsWith("Getting") && <small>{busy}</small>}
    </span>
  );
}
