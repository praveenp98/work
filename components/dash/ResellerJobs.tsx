"use client";
import { useCallback, useEffect, useState } from "react";
import { LoadingText } from "@/components/LoadingText";
import { track } from "@/lib/analytics";
import { officeAct } from "@/lib/client/office";
import { USD, type Currency } from "@/lib/currency";
import { DISPOSITIONS, type Disposition } from "@/lib/reseller";
import type { ResellerView } from "@/lib/reseller-amazon";
import { ResellerPrices } from "./ResellerPrices";

type View = ResellerView & { ok: boolean; note?: string; error?: string };
const post = (url: string, body: object) => fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
const ago = (iso?: string | null) => { if (!iso) return ""; const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000); return m < 2 ? "just now" : m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };

/**
 * Reseller jobs on the Today page (lib/reseller.ts), for both plans: Buy Box lost (one-tap match inside the seller's
 * min/max), aged stock before Amazon's surcharges (one-tap price drop or removal), and stock running out. Nothing
 * changes in Amazon without a tap; price changes are undoable, removals are not once Amazon starts them.
 */
export function ResellerJobs({ token, account, cur = USD }: { token: string; account: string; cur?: Currency }) {
  const $ = (n?: number) => (n == null ? "–" : `${cur.symbol}${n.toFixed(2)}`); // prices need cents
  const [v, setV] = useState<View | null>(null);
  const [loading, setLoading] = useState<"first" | "buybox" | "stock" | null>("first");
  const [err, setErr] = useState("");
  const [table, setTable] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async (refresh?: "buybox" | "stock") => {
    setLoading(refresh ?? "first"); setErr("");
    const d = (await post("/api/w/reseller", { t: token, account, refresh })) as View;
    setLoading(null);
    if (d.ok) setV(d); else setErr(d.error ?? "Couldn't load your Buy Box and stock.");
  }, [token, account]);
  useEffect(() => { load(); }, [load]);

  if (loading === "first" && !v) return <div className="tw rs"><LoadingText steps={["Reading your FBA stock…", "Checking who holds the Buy Box on your top SKUs…", "Working out match prices inside your min/max…"]} every={4000} /></div>;
  if (!v) return err ? <p className="err rs">{err}</p> : null;

  const lost = v.buybox?.items.filter((i) => i.state === "lost" || i.state === "shared") ?? [];
  const none = v.buybox?.items.filter((i) => i.state === "none") ?? [];
  const parts = [lost.length && `${lost.length} Buy Box${lost.length === 1 ? "" : "es"} lost`, v.soon.length && `${v.soon.length} running out`, v.aged.units && `${v.aged.units} units aging into fees`].filter(Boolean);

  return (
    <div className="tw rs">
      <div className="tw-head">
        <div>
          <h2>Buy Box &amp; stock</h2>
          <p className="rd-split">{parts.length ? parts.join(" · ") : "Nothing urgent on your offers or stock."}{v.buybox?.at ? ` · checked ${ago(v.buybox.at)}` : ""}</p>
        </div>
        <div className="rs-head-act">
          <button className="btn ghost small" onClick={() => setTable((x) => !x)} aria-expanded={table}>Min / max prices</button>
          <button className="linkbtn" disabled={!!loading} onClick={() => load("buybox")}>{loading === "buybox" ? "Checking…" : "Check now"}</button>
        </div>
      </div>
      {v.note && <p className="fine">{v.note}</p>}
      {err && <p className="err">{err}</p>}
      {table && <ResellerPrices token={token} account={account} rows={v.table} cur={cur} onSaved={(d) => setV((x) => (x ? { ...x, ...d } : x))} />}

      <ul className="tw-list">
        {lost.length > 0 && (
          <Row id="buybox" icon="🏷️" open={open} setOpen={setOpen} title={`Buy Box lost on ${lost.length} SKU${lost.length === 1 ? "" : "s"}`}
            why="Another seller wins the sale. Match their price inside your own min / max with one tap. Undo puts the old price back.">
            <ul className="tw-items">
              {lost.map((i) => <BuyBoxLine key={i.sku} token={token} account={account} i={i} $={$} reload={() => load()} />)}
            </ul>
            <p className="tw-guard"><span>✓ Never below your min or above your max</span><span>✓ Checked by DataDoe first</span><span>↩ Undo armed</span></p>
          </Row>
        )}
        {lost.length === 0 && v.buybox && !v.buybox.error && v.buybox.checked > 0 && (
          <li className="tw-job tw-c"><div className="tw-row"><span className="tw-ic" aria-hidden>✅</span><span className="tw-main"><span className="tw-title"><b>You hold the Buy Box on the {v.buybox.checked - none.length} SKU{v.buybox.checked - none.length === 1 ? "" : "s"} I checked</b></span><span className="tw-why">{none.length ? `${none.length} show no Buy Box at all on Amazon (often a price far above what Amazon thinks is fair).` : "Your busiest in-stock SKUs. I check again every few hours."}</span></span></div></li>
        )}
        {v.buybox?.error && <li className="tw-job tw-c"><div className="tw-row"><span className="tw-ic" aria-hidden>🏷️</span><span className="tw-main"><span className="tw-title"><b>Buy Box check</b></span><span className="tw-why">{v.buybox.error}</span></span></div></li>}
        {!v.sellerKnown && v.stockAt && <li className="fine">Your Amazon seller ID isn&apos;t in the stock report yet, so I can&apos;t tell your offers from others. It fills in after tomorrow&apos;s pull.</li>}

        {v.aged.items.length > 0 && (
          <Row id="aged" icon="⏳" open={open} setOpen={setOpen} title={`Aged stock: ${v.aged.units} unit${v.aged.units === 1 ? "" : "s"} past 180 days${v.aged.fees >= 1 ? `, ~${$(v.aged.fees)} in fees coming` : ""}`}
            why="Amazon charges an aged-inventory surcharge after 181 days and more as units age. Sell them faster with a price drop, or remove them.">
            <ul className="tw-items">
              {v.aged.items.map((a) => <AgedLine key={a.sku} token={token} account={account} a={a} $={$} reload={() => load()} />)}
            </ul>
            {v.aged.next > 0 && <p className="fine">{v.aged.next} more unit{v.aged.next === 1 ? "" : "s"} are 91–180 days old: they cross into surcharges within 90 days.</p>}
          </Row>
        )}

        {v.soon.length > 0 && (
          <Row id="soon" icon="📦" open={open} setOpen={setOpen} title={`${v.soon.length} SKU${v.soon.length === 1 ? "" : "s"} run out within 5 days`} why="At the last 30 days' pace. Restock from the restock job below, or raise the price a little to stretch what's left.">
            <ul className="tw-items">
              {v.soon.map((s) => <li key={s.sku}><span className="ji-l"><b>{s.name}</b> · {s.sku}</span><span className="ji-d">{s.daysLeft <= 0 ? "Out today" : `~${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"} left`}{s.inbound ? ` · ${s.inbound} on the way` : " · nothing on the way"}</span></li>)}
            </ul>
          </Row>
        )}
      </ul>

      {v.recent.length > 0 && (
        <div className="rs-recent">
          <p className="fine"><b>Changed this week</b></p>
          <ul>
            {v.recent.map((r) => <RecentLine key={r.id} token={token} r={r} $={$} reload={() => load()} />)}
          </ul>
        </div>
      )}
      <p className="fine">Prices and offers come from Amazon&apos;s own APIs through DataDoe: no scraping. Stock and aging are Amazon&apos;s FBA Inventory Health report{v.stockAt ? ` (${ago(v.stockAt)})` : ""}.</p>
    </div>
  );
}

function Row({ id, icon, title, why, open, setOpen, children }: { id: string; icon: string; title: string; why: string; open: string | null; setOpen: (x: string | null) => void; children: React.ReactNode }) {
  const on = open === id;
  return (
    <li id={`job-rs-${id}`} className={`tw-job tw-c${on ? " is-open" : ""}`}>
      <div className="tw-row">
        <span className="tw-ic" aria-hidden>{icon}</span>
        <button className="tw-main" onClick={() => setOpen(on ? null : id)} aria-expanded={on}>
          <span className="tw-title"><b>{title}</b></span>
          <span className="tw-why">{why}</span>
        </button>
        <div className="tw-right">
          <button className="btn small" onClick={() => setOpen(on ? null : id)}>{on ? "Close" : "Review"}</button>
          <button className={`tw-chev${on ? " on" : ""}`} onClick={() => setOpen(on ? null : id)} aria-label={on ? "Hide details" : "Show details"}>▾</button>
        </div>
      </div>
      {on && <div className="tw-body">{children}</div>}
    </li>
  );
}

type BB = NonNullable<View["buybox"]>["items"][number];
function BuyBoxLine({ token, account, i, $, reload }: { token: string; account: string; i: BB; $: (n?: number) => string; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function go() {
    if (!i.match.ok || !i.match.price) return;
    setBusy(true); setMsg(null);
    track("reseller_price_match", { capped: i.match.capped ?? "none" });
    const d = await post("/api/w/reseller/price", { t: token, account, sku: i.sku, price: i.match.price, approve: true, why: "buybox" });
    setBusy(false);
    setMsg(d.ok ? { ok: true, text: `Done: ${$(i.price)} → ${$(i.match.price)}${d.pending ? " (Amazon is still applying it)" : ""}. Undo is below.` } : { ok: false, text: d.error ?? "Try again." });
    if (d.ok) { officeAct("lab", `Matched the Buy Box on ${i.sku} ✓`); reload(); }
  }
  const w = i.winner;
  return (
    <li className="rs-line">
      <span className="ji-l"><b>{i.name}</b> · {i.sku}</span>
      <span className="ji-v">
        {i.match.ok ? <button className="btn small" disabled={busy} onClick={go}>{busy ? "Changing…" : `Match price ${$(i.match.price)}`}</button> : <button className="btn small ghost" disabled title={i.match.why}>Match price</button>}
      </span>
      <span className="ji-d">
        You {$(i.price)} · Buy Box {$(w?.landed)}{w ? ` (${w.fba ? "FBA" : "seller-fulfilled"})` : ""}{i.state === "shared" ? ` · you hold ${Math.round(i.ours)}%` : ""}{i.amazonSells ? " · Amazon sells this too" : ""}
        {" · "}{i.min != null ? <>min {$(i.min)}{i.minSource === "breakeven" ? " (break-even: cost + Amazon fees)" : ""}</> : <b>no minimum set</b>}{i.max != null ? ` · max ${$(i.max)}` : ""}
      </span>
      <span className="ji-d">{i.match.ok ? i.match.why : i.match.why === "Set your minimum price first" ? "Set your minimum price first (Min / max prices, above)." : i.match.why}</span>
      {msg && <span className={msg.ok ? "ji-d rs-ok" : "ji-d err"} role="status">{msg.text}</span>}
    </li>
  );
}

type AG = View["aged"]["items"][number];
function AgedLine({ token, account, a, $, reload }: { token: string; account: string; a: AG; $: (n?: number) => string; reload: () => void }) {
  const [busy, setBusy] = useState<"drop" | "remove" | null>(null);
  const [rm, setRm] = useState(false);
  const [qty, setQty] = useState(a.removeQty);
  const [disp, setDisp] = useState<Disposition>("return");
  const [ok, setOk] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function drop() {
    if (!a.drop) return;
    setBusy("drop"); setMsg(null);
    const d = await post("/api/w/reseller/price", { t: token, account, sku: a.sku, price: a.drop.price, approve: true, why: "aged" });
    setBusy(null);
    setMsg(d.ok ? { ok: true, text: `Price ${$(a.price)} → ${$(a.drop.price)}. Undo is below.` } : { ok: false, text: d.error ?? "Try again." });
    if (d.ok) { track("reseller_aged_drop"); reload(); }
  }
  async function remove() {
    setBusy("remove"); setMsg(null);
    const d = await post("/api/w/reseller/removal", { t: token, account, sku: a.sku, qty, disposition: disp, confirm: ok });
    setBusy(null);
    setMsg(d.ok ? { ok: true, text: `Removal order ${d.orderId} sent to Amazon (${qty} unit${qty === 1 ? "" : "s"}). Cancel it in Seller Central while it's pending if you change your mind.` } : { ok: false, text: d.error ?? "Try again." });
    if (d.ok) { track("reseller_removal", { disposition: disp }); setRm(false); reload(); }
  }
  return (
    <li className="rs-line">
      <span className="ji-l"><b>{a.name}</b> · {a.sku}</span>
      <span className="ji-v">{a.fees >= 0.01 ? `~${$(a.fees)}` : ""}</span>
      <span className="ji-d">
        {a.over180} unit{a.over180 === 1 ? "" : "s"} past 180 days{a.over270 ? ` (${a.over270} past 270` : ""}{a.over365 ? `, ${a.over365} past 365` : ""}{a.over270 ? ")" : ""} · {a.avail} available
        {a.ais ? ` · surcharge ~${$(a.ais)}` : ""}{a.storage && a.over180 ? ` + storage ~${$(a.storage)} next month` : ""}{a.rec && !/NoExcess/i.test(a.rec) ? ` · Amazon suggests: ${a.rec}${a.recPrice ? ` at ${$(a.recPrice)}` : ""}` : ""}
      </span>
      <span className="rs-acts">
        {a.drop ? <button className="btn small ghost" disabled={!!busy} onClick={drop}>{busy === "drop" ? "Changing…" : `Drop price to ${$(a.drop.price)}${a.drop.capped ? " (your min)" : " (−10%)"}`}</button>
          : <button className="btn small ghost" disabled title={a.min == null ? "Set your minimum price first" : "Already at your minimum"}>{a.min == null ? "Set your minimum price first" : "At your minimum"}</button>}
        <button className="btn small ghost" disabled={!!busy || a.avail < 1} onClick={() => setRm((x) => !x)}>Remove…</button>
      </span>
      {rm && (
        <div className="rs-confirm" role="group" aria-label="Removal order">
          <label>Units <input type="number" min={1} max={a.avail} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(a.avail, Math.floor(Number(e.target.value) || 1))))} /></label>
          <div className="rs-disp">
            {(Object.keys(DISPOSITIONS) as Disposition[]).map((k) => <label key={k}><input type="radio" name={`d-${a.sku}`} checked={disp === k} onChange={() => setDisp(k)} /> {DISPOSITIONS[k]}</label>)}
          </div>
          {disp === "return" && <p className="fine">Goes to the ship-from address on your restock card. Amazon charges a removal fee per unit.</p>}
          <label className="rs-ok-box"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> I understand this can&apos;t be undone once Amazon starts it.</label>
          <button className="btn small danger-btn" disabled={!ok || busy === "remove"} onClick={remove}>{busy === "remove" ? "Sending to Amazon…" : `Create removal order (${qty})`}</button>
        </div>
      )}
      {msg && <span className={msg.ok ? "ji-d rs-ok" : "ji-d err"} role="status">{msg.text}</span>}
    </li>
  );
}

function RecentLine({ token, r, $, reload }: { token: string; r: View["recent"][number]; $: (n?: number) => string; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function undo() {
    if (!confirm(`Put ${r.sku} back to ${$(r.from)} in Amazon?`)) return;
    setBusy(true); setErr("");
    const d = await post("/api/w/undo", { t: token, id: r.id });
    setBusy(false);
    if (d.ok) { track("change_undone", { auto: false, kind: "price" }); reload(); } else setErr(d.error ?? "Try again.");
  }
  return (
    <li>
      {r.kind === "price" ? <>{r.sku}: {$(r.from)} → {$(r.to)} <small>({r.why})</small></> : <>{r.sku}: removal of {r.to} unit{r.to === 1 ? "" : "s"} <small>(not undoable once Amazon starts it)</small></>}
      {r.kind === "price" && (r.status === "reverted" ? <small> · undone</small> : <> · <button className="linkbtn" disabled={busy} onClick={undo}>{busy ? "Undoing…" : "↩ Undo"}</button></>)}
      {err && <span className="err"> {err}</span>}
    </li>
  );
}
