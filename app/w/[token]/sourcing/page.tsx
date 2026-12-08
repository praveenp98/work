import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResellerSourcing } from "@/components/dash/ResellerSourcing";
import { hasAccess } from "@/lib/access";
import { currencyOf } from "@/lib/currency";
import { acctLabel } from "@/lib/health";
import { hireUrl } from "@/lib/paywall";
import { getStore } from "@/lib/store";
import { can, tierOf } from "@/lib/tier";
import { loadWorkspace } from "@/lib/workspace";
import { publicSourcingOn } from "@/lib/public-sourcing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sourcing check · Rocco", robots: { index: false, follow: false } };

/** Sourcing ROI check for arbitrage / wholesale buys (lib/reseller.ts, docs/RESELLER.md). Both plans. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const ok = hasAccess(ws) && can(ws, "sourcing");
  return (
    <section className="ps-page">
      <h1>Sourcing check</h1>
      <p className="hello-lede">Paste what you&apos;re thinking of buying. Rocco asks Amazon for today&apos;s Buy Box price and Amazon&apos;s fees, then tells you the profit and ROI per unit.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/sourcing?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {!ok ? (
        <>
          <p><a className="btn" href={hireUrl(ws)}>{tierOf(ws) === "reseller" ? "Start Rocco Reseller" : "Hire Rocco"} to check ROI before you buy</a></p>
          {publicSourcingOn() && <p className="fine">Or try the <Link href="/free/sourcing-roi-check">free sourcing check</Link>: up to 10 ASINs, US marketplace, no login.</p>}
        </>
      ) : !account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>. Prices and fees come from your own Amazon account&apos;s marketplace.</p>
      ) : (
        <ResellerSourcing token={token} account={account.id} cur={currencyOf(account.country)} />
      )}
    </section>
  );
}
