"use client";
import { useState } from "react";
import { Waiting } from "@/components/Waiting";
import { track } from "@/lib/analytics";
import { USD, type Currency } from "@/lib/currency";
import { parseSourcing, PUBLIC_SOURCING, SOURCING_CAP, sourcingCsv, VERDICT, type SourcingResult } from "@/lib/reseller";

const LABEL = { buy: "Buy", thin: "Thin", skip: "Skip" } as const;
const EXAMPLE = "B0HK36NFVG, 8.50, 0.50, 0.75\nB0BNTYW5SF, 14.00";

/**
 * Sourcing ROI check (lib/reseller.ts): paste or upload ASIN + buy cost (+ prep, inbound shipping per unit). Rocco asks
 * Amazon for the current Buy Box price and its own fee estimate at that price, then shows profit, ROI and a verdict.
 * free = the public no-login tool (/free/sourcing-roi-check → /api/free/sourcing): ≤ 10 lines, US, Rocco's own account.
 */
export function ResellerSourcing({ token, account, cur = USD, free }: { token?: string; account?: string; cur?: Currency; free?: boolean }) {
  const cap = free ? PUBLIC_SOURCING.lines : SOURCING_CAP;
  const $ = (n?: number) => (n == null ? "–" : `${n < 0 ? "-" : ""}${cur.symbol}${Math.abs(n).toFixed(2)}`);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<{ results: SourcingResult[]; errors: string[]; dropped: number; at: string } | null>(null);

  async function file(f?: File | null) {
    if (!f) return;
    if (f.size > 500_000) return setErr("That file is too big. Keep it to a few hundred rows.");
    setText((await f.text()).slice(0, 20_000));
  }
  async function check() {
    setBusy(true); setErr("");
    const d = free
      ? await fetch("/api/free/sourcing", { method: "POST", headers: { "content-type": "application/json", "x-rocco-tap": "1" }, body: JSON.stringify({ text }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }))
      : await fetch("/api/w/reseller/sourcing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, account, text }) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
    setBusy(false);
    if (!d.ok) { setErr(d.error ?? "Try again."); return; }
    setRes(d);
    track(free ? "free_sourcing_checked" : "sourcing_checked", { asins: d.results.length, buy: d.results.filter((r: SourcingResult) => r.verdict === "buy").length });
  }
  function download() {
    if (!res) return;
    const url = URL.createObjectURL(new Blob([sourcingCsv(res.results)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `rocco-sourcing-${res.at.slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }
  const n = Math.min(cap, parseSourcing(text).items.length); // what will actually be checked (header and bad lines left out)

  return (
    <div className="rs-src">
      <div className="rs-in">
        <label htmlFor="rs-text"><b>One product per line:</b> ASIN, buy cost, prep per unit (optional), inbound shipping per unit (optional)</label>
        <textarea id="rs-text" rows={8} value={text} placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        <div className="rs-in-act">
          <button className="btn" disabled={busy || !text.trim()} onClick={check}>{busy ? "Checking…" : n ? `Check ${n} ASIN${n === 1 ? "" : "s"}` : "Check ASINs"}</button>
          <label className="btn ghost small rs-file">Upload CSV<input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => file(e.target.files?.[0])} hidden /></label>
          <span className="fine">Up to {cap} per check{free ? ", US marketplace, 5 free checks a day" : ""}.</span>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      {/* lib/reseller-amazon.ts sourcingCheck: one competitive-summary read, then one fees read, each polled every 3 s. */}
      <Waiting active={busy} title={`Checking ${n || ""} ASIN${n === 1 ? "" : "s"}`.replace("  ", " ")} total={22} steps={[
        { at: 0, text: "Asking Amazon for the current Buy Box price of each ASIN" },
        { at: 9, text: "Getting Amazon's fee estimate (referral + FBA) at that price" },
        { at: 18, text: "Working out profit and ROI per unit" },
      ]} />

      {res && (
        <>
          <div className="ps-sum">
            {(["buy", "thin", "skip"] as const).map((k) => <div key={k}><span>{LABEL[k]}</span><b>{res.results.filter((r) => r.verdict === k).length}</b></div>)}
            <div><span>Checked</span><b>{res.results.length}</b></div>
          </div>
          {(res.errors.length > 0 || res.dropped > 0) && <p className="fine">{res.dropped ? `${res.dropped} line${res.dropped === 1 ? "" : "s"} over the ${cap} limit were left out. ` : ""}{res.errors.join(" ")}</p>}
          <div className="ps-tw">
            <table className="ps-t rs-t">
              <thead><tr><th>ASIN</th><th>Verdict</th><th>Sell price</th><th>Amazon fees</th><th>Your cost</th><th>Profit / unit</th><th>Margin</th><th>ROI</th><th>Offers</th></tr></thead>
              <tbody>
                {res.results.map((r) => (
                  <tr key={r.asin}>
                    <td><b>{r.asin}</b></td>
                    <td className="ps-name"><span className={`rs-v v-${r.verdict}`}>{LABEL[r.verdict]}</span><small>{r.why}</small></td>
                    <td>{$(r.sell)}{r.source && <span className="ps-est">{r.source === "buybox" ? "Buy Box" : "lowest offer"}</span>}</td>
                    <td>{$(r.fees)}</td>
                    <td>{$(r.cost + r.prep + r.ship)}{(r.prep || r.ship) ? <span className="ps-est">{$(r.cost)} + {$(r.prep + r.ship)} prep/ship</span> : null}</td>
                    <td>{$(r.profit)}</td>
                    <td>{r.margin == null ? "–" : `${Math.round(r.margin * 100)}%`}</td>
                    <td>{r.roi == null ? "–" : `${Math.round(r.roi * 100)}%`}</td>
                    <td>{r.offers}{r.amazonSells ? <span className="ps-est">incl. Amazon</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rs-in-act"><button className="btn small ghost" onClick={download}>Download CSV</button><span className="fine">Prices checked {new Date(res.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. They change during the day.</span></div>
        </>
      )}

      <details className="rs-assume" open={!res}>
        <summary><b>How Rocco works it out</b> (assumptions)</summary>
        <ul>
          <li><b>Sell price</b> = the Buy Box (featured offer) price incl. shipping, right now, from Amazon&apos;s competitive summary. No Buy Box → the lowest new offer. Prices move during the day.</li>
          <li><b>Amazon fees</b> = Amazon&apos;s own estimate at that price, sold through FBA: referral fee + FBA fulfilment fee. Not included: monthly storage, aged-stock surcharges, returns, taxes, inbound placement fees.</li>
          <li><b>Profit per unit</b> = sell price − Amazon fees − buy cost − prep − inbound shipping. <b>ROI</b> = profit ÷ (buy cost + prep + shipping). <b>Margin</b> = profit ÷ sell price.</li>
          <li><b>Buy</b>: ROI {Math.round(VERDICT.buyRoi * 100)}%+ and at least {cur.symbol}{VERDICT.buyProfit} a unit. <b>Skip</b>: loses money or ROI under {Math.round(VERDICT.skipRoi * 100)}%. <b>Thin</b>: everything in between.</li>
          <li><b>Not shown, on purpose:</b> sales rank and how fast it sells. Amazon&apos;s official pricing and fee APIs don&apos;t give that for products you don&apos;t sell, and Rocco doesn&apos;t scrape Amazon or use Keepa. Check demand yourself before you buy, and check you&apos;re allowed to sell the brand (ungating).</li>
        </ul>
      </details>
    </div>
  );
}
