import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../../brand-ads.css";
import { BrandAdsStudio } from "@/components/dash/BrandAdsStudio";
import { hasAccess, isAudit } from "@/lib/access";
import { currencyOf } from "@/lib/currency";
import { acctLabel } from "@/lib/health";
import { hireUrl, upgradeUrl } from "@/lib/paywall";
import { can } from "@/lib/tier";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Brand ads · Rocco", robots: { index: false, follow: false } };

/** Brand ads (lib/sb-ads.ts): Sponsored Brands video ads made from the product photo, and product image ads. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string; sku?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const items = account ? (ws.amazon?.products?.[account.id]?.items ?? []).filter((p) => p.asin) : [];
  const paid = hasAccess(ws) || isAudit(ws);
  return (
    <section className="sb-page">
      <h1>Brand ads</h1>
      <p className="hello-lede">The ad at the top of Amazon&apos;s search results: a short video made from your product photo, or a row of your products. Rocco builds the campaign with bids worked back from your price, and Pause undoes it.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/brand-ads?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {!paid ? (
        <p><a className="btn" href={hireUrl(ws)}>Hire Rocco to make brand ads</a></p>
      ) : !can(ws, "ads") ? (
        <p><a className="btn" href={upgradeUrl(ws)}>Brand ads come with Hire Rocco</a></p>
      ) : !account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>.</p>
      ) : !items.length ? (
        <div className="rd-empty"><b>Your products show up here after the next data pull.</b><span>Brand ads need the products and their ASINs from the profit table.</span></div>
      ) : (
        <BrandAdsStudio token={token} account={account.id} sym={currencyOf(account.country).symbol.trim()} items={items.slice(0, 80).map((p) => ({ sku: p.sku, asin: p.asin!, title: p.title ?? p.sku, units: p.units }))} first={sp.sku} ads={(ws.amazon?.brandAds ?? []).filter((a) => a.account === account.id).slice(-20).reverse()} audit={isAudit(ws) ? hireUrl(ws) : undefined} />
      )}
    </section>
  );
}
