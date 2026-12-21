"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MARKETS } from "@/lib/season";
import type { LaunchKit } from "@/lib/launch-kit";

export interface StudioOption { sku: string; name: string; copy?: { title: string; bullets: string[]; searchTerms: string } }

/** Create or edit a launch kit. Saves to the workspace only (nothing goes to Amazon). */
export function KitForm({ token, kit, studio }: { token: string; kit?: LaunchKit; studio: StudioOption[] }) {
  const router = useRouter();
  const [f, setF] = useState({
    name: kit?.name ?? "", what: kit?.what ?? "", market: kit?.market ?? "US", launchDate: kit?.launchDate ?? "", price: kit?.price ? String(kit.price) : "", margin: kit?.margin ? String(Math.round(kit.margin * 100)) : "",
    category: kit?.category ?? "", hasGtin: kit?.hasGtin ?? false, hasBrandRegistry: kit?.hasBrandRegistry ?? false,
    title: kit?.copy?.title ?? "", bullets: (kit?.copy?.bullets ?? []).join("\n"), searchTerms: kit?.copy?.searchTerms ?? "", studioSku: kit?.studioSku ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string; checked?: boolean; type?: string } }) => setF({ ...f, [k]: e.target.type === "checkbox" ? Boolean(e.target.checked) : e.target.value });

  function pickStudio(sku: string) {
    const s = studio.find((x) => x.sku === sku);
    setF({ ...f, studioSku: sku, ...(s?.copy && !f.title && !f.bullets ? { title: s.copy.title, bullets: s.copy.bullets.join("\n"), searchTerms: s.copy.searchTerms } : {}), ...(!f.name && s ? { name: s.name } : {}) });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/w/launch-kit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, op: "save", id: kit?.id, kit: { ...f, price: Number(f.price) || undefined, margin: Number(f.margin) ? Number(f.margin) / 100 : undefined } }) }).then((x) => x.json()).catch(() => ({ ok: false, error: "Couldn't save. Check your connection and try again." }));
    setBusy(false);
    if (!r.ok) { setErr(r.error ?? "Couldn't save."); return; }
    router.push(`/w/${token}/launch-kit?kit=${r.kit.id}`);
    router.refresh();
  }

  return (
    <form className="lk-form" onSubmit={save}>
      <fieldset>
        <legend>The product</legend>
        <label>Name<input required value={f.name} onChange={set("name")} placeholder="Bamboo cutting board" maxLength={120} /></label>
        <label>In one line<input value={f.what} onChange={set("what")} placeholder="3 sizes, juice groove, $39" maxLength={400} /></label>
        <div className="lk-row">
          <label>Marketplace<select value={f.market} onChange={set("market")}>{MARKETS.map((m) => <option key={m.code} value={m.code}>{m.flag} {m.name}</option>)}</select></label>
          <label>Launch date<input type="date" value={f.launchDate} onChange={set("launchDate")} /></label>
          <label>Price<input inputMode="decimal" value={f.price} onChange={set("price")} placeholder="39.00" /></label>
          <label>Profit before ads <small>(optional, %)</small><input inputMode="decimal" value={f.margin} onChange={set("margin")} placeholder="40" /></label>
        </div>
        <label>Category<input value={f.category} onChange={set("category")} placeholder="Kitchen, toys, supplements…" maxLength={80} /></label>
        <div className="lk-ticks">
          <label><input type="checkbox" checked={f.hasGtin} onChange={set("hasGtin")} /> I have barcodes (UPC/EAN)</label>
          <label><input type="checkbox" checked={f.hasBrandRegistry} onChange={set("hasBrandRegistry")} /> My brand is in Brand Registry</label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Listing copy and images</legend>
        <p className="fine">Make them in the image studio (&ldquo;Any Amazon product link&rdquo; → leave the link empty → &ldquo;Write it for me&rdquo;), then pick that product here so its images and review link show in the kit.</p>
        {studio.length > 0 && (
          <label>From the image studio<select value={f.studioSku} onChange={(e) => pickStudio(e.target.value)}><option value="">Not yet</option>{studio.map((s) => <option key={s.sku} value={s.sku}>{s.name}</option>)}</select></label>
        )}
        <label>Title<input value={f.title} onChange={set("title")} maxLength={200} /></label>
        <label>Bullets (one per line)<textarea rows={5} value={f.bullets} onChange={set("bullets")} /></label>
        <label>Search terms<input value={f.searchTerms} onChange={set("searchTerms")} maxLength={500} /></label>
      </fieldset>
      {err && <p className="lk-err" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Saving…" : kit ? "Save the kit" : "Make my launch kit"}</button>
    </form>
  );
}
