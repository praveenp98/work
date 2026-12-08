import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";
import { modeOf } from "@/lib/modes";
import { brandTermsOf } from "@/lib/extra-data";
import { ExtraCheck } from "@/components/dash/ExtraCheck";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account health · Rocco", robots: { index: false, follow: false } };

const ago = (at?: string) => (at ? new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
const pct = (n: number) => `${Math.round(n * 100)}%`;

/**
 * Account health per account (Seller Central's Account Health, via DataDoe; new alerts are texted daily) and brand
 * defense (who takes the clicks and sales on searches for your own brand name, from Brand Analytics). Each account is
 * shown from its own data only. Data is checked at most once a day unless someone taps Check now.
 */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const store = getStore();
  const ws = store ? await loadWorkspace(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = (ws.amazon?.accounts ?? []).filter((a) => a.accountType !== "VENDOR");
  return (
    <main className="wrap dash-page">
      <h1>Account health</h1>
      <p className="lede">Amazon&apos;s Account Health page for each account, checked every morning. A new problem is texted to your team the day it shows up.</p>
      {!accounts.length && <p className="fine">Connect a Seller Central account to see its health here.</p>}
      {accounts.map((a) => {
        const h = ws.extra?.[a.id]?.health;
        const d = ws.extra?.[a.id]?.defense;
        const mode = modeOf(ws, a);
        return (
          <section key={a.id} className="card hx">
            <h2>{a.name}</h2>
            {!h && <p className="fine">Not checked yet. <ExtraCheck token={token} accountId={a.id} kind="health" label="Check account health" force={false} /></p>}
            {h?.error && <p className="fine">{h.error} <ExtraCheck token={token} accountId={a.id} kind="health" label="Try again" /></p>}
            {h?.data && (
              <>
                <p className="fine">
                  {h.data.score !== undefined ? <>Account Health Rating <b>{h.data.score}</b>{h.data.status ? ` (${h.data.status})` : ""} · </> : null}
                  Amazon&apos;s data from {h.data.at ?? "—"} · checked {ago(h.at)} <ExtraCheck token={token} accountId={a.id} kind="health" />
                </p>
                {h.data.alerts.length === 0 ? <p className="hx-ok">✓ Nothing needs attention.</p> : (
                  <ul className="hx-list">
                    {h.data.alerts.map((x) => <li key={x.id} className={x.level}><b>{x.level === "critical" ? "Act now" : "Watch"}: {x.text}</b><span>{x.fix}</span></li>)}
                  </ul>
                )}
              </>
            )}
            {mode !== "reseller" && (
              <div className="hx-def">
                <h3>Brand defense</h3>
                <p className="fine">Searches for your brand name ({brandTermsOf(ws, a.id).join(", ") || "add brand names in Strategy"}) where other brands take clicks and sales. From Amazon Brand Analytics (Brand Registry only).</p>
                {!d && <ExtraCheck token={token} accountId={a.id} kind="defense" label="Check brand searches" force={false} />}
                {d?.error && <p className="fine">{d.error}</p>}
                {d?.data && (d.data.rows.length === 0 ? <p className="hx-ok">✓ No other brand in the top 3 clicked products on your brand searches. <ExtraCheck token={token} accountId={a.id} kind="defense" /></p> : (
                  <table className="hx-t">
                    <thead><tr><th>Search</th><th>Your share of sales</th><th>Rivals in the top 3</th><th>What to do</th></tr></thead>
                    <tbody>{d.data.rows.map((r) => (
                      <tr key={r.term}><td>{r.term}</td><td>{pct(r.ownConv)}</td><td>{r.rivals.map((x) => `${x.asin} (${pct(x.conv)} of sales)`).join(", ")}</td><td>{r.action}</td></tr>
                    ))}</tbody>
                  </table>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
