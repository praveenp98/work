import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { modeOf } from "@/lib/modes";
import { ExtraCheck } from "@/components/dash/ExtraCheck";
import { ConnectVendor } from "@/components/dash/ConnectVendor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vendor Central · Rocco", robots: { index: false, follow: false } };

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 1000) / 10}%`);
const money = (n: number, c?: string) => `${n < 0 ? "−" : ""}${c && c !== "USD" ? `${c} ` : "$"}${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/**
 * Vendor Central (1P): purchase orders (confirmation and fill rate, shortages), deductions from payments with how to
 * dispute each one, retail readiness per ASIN. Sponsored ads for vendors run through the same jobs as sellers.
 * Rocco can't file a dispute or see chargeback reason codes: DataDoe's vendor data doesn't carry them.
 */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const ws = store ? await loadWorkspace(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = (ws.amazon?.accounts ?? []).filter((a) => a.accountType === "VENDOR" || modeOf(ws, a) === "vendor");
  return (
    <main className="wrap dash-page">
      <h1>Vendor Central</h1>
      <p className="lede">Purchase orders, deductions and retail readiness for your Vendor Central accounts. Sponsored ads are on Today, like any account.</p>
      {!accounts.length && <div className="card"><p>No Vendor Central account is connected yet.</p><ConnectVendor token={token} /></div>}
      {accounts.map((a) => {
        const v = ws.extra?.[a.id]?.vendor;
        const po = v?.data?.po, dd = v?.data?.deductions, rr = v?.data?.readiness;
        return (
          <section key={a.id} className="card hx">
            <h2>{a.name}</h2>
            {!v && <p className="fine">Not loaded yet. <ExtraCheck token={token} accountId={a.id} kind="vendor" label="Load purchase orders and payments" force={false} /></p>}
            {v?.error && <p className="fine">{v.error} <ExtraCheck token={token} accountId={a.id} kind="vendor" label="Try again" /></p>}
            {v?.data && <p className="fine">Last 90 days · checked {new Date(v.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} <ExtraCheck token={token} accountId={a.id} kind="vendor" /></p>}
            {v?.data?.missing.map((m) => <p key={m} className="fine">{m}</p>)}
            {po && (
              <>
                <h3>Purchase orders</h3>
                <div className="hx-kpis">
                  <span><b>{po.open}</b> open</span><span><b>{po.closed}</b> closed</span>
                  <span><b>{pct(po.confirmRate)}</b> of units confirmed</span><span><b>{pct(po.fillRate)}</b> of confirmed units received</span>
                  <span><b>{money(po.value, po.currency)}</b> accepted</span>
                </div>
                {po.confirmRate !== null && po.confirmRate < 0.9 && <p className="fine">Confirming under 90% of ordered units lowers what Amazon orders next time. Confirm what you can ship; reject early what you can&apos;t.</p>}
                {po.shortages.length > 0 && (
                  <table className="hx-t"><thead><tr><th>PO</th><th>ASIN</th><th>Confirmed</th><th>Received</th><th>Value short</th></tr></thead>
                    <tbody>{po.shortages.slice(0, 20).map((s) => <tr key={`${s.po}:${s.asin}`}><td>{s.po}</td><td>{s.asin}</td><td>{s.accepted}</td><td>{s.received}</td><td>{money(s.value, po.currency)}</td></tr>)}</tbody></table>
                )}
              </>
            )}
            {dd && (
              <>
                <h3>Deductions · {money(dd.total)}</h3>
                <p className="fine">From Amazon&apos;s payments. Amazon&apos;s payment data has no chargeback reason code, so each line says what it most likely is and how to dispute it in Vendor Central. Rocco can&apos;t file the dispute for you.</p>
                {dd.items.length === 0 ? <p className="hx-ok">✓ No deductions in the last 90 days.</p> : (
                  <table className="hx-t"><thead><tr><th>Date</th><th>Invoice</th><th>What</th><th>Amount</th><th>How to dispute</th></tr></thead>
                    <tbody>{dd.items.slice(0, 30).map((x, i) => <tr key={`${x.invoice}:${i}`}><td>{x.date}</td><td>{x.invoice}</td><td>{x.description || x.type}</td><td>{money(x.amount, x.currency)}</td><td>{x.suggestion}</td></tr>)}</tbody></table>
                )}
              </>
            )}
            {rr && (
              <>
                <h3>Retail readiness · {rr.ready} of {rr.total} ready</h3>
                {rr.items.filter((i) => i.missing.length).slice(0, 30).map((i) => <p key={i.asin} className="fine"><b>{i.asin}</b> {i.title}: {i.missing.join(", ")}</p>)}
                <p className="fine">Listing changes go through Products → Listing, with the compliance check and your approval.</p>
              </>
            )}
          </section>
        );
      })}
      {accounts.length > 0 && <ConnectVendor token={token} again />}
    </main>
  );
}
