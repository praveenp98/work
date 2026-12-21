import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductsStudio } from "@/components/dash/ProductsStudio";
import { KitLive } from "@/components/launch/KitLive";
import "../../../launch-kit.css";
import { AiShoppingCard } from "@/components/ai-ready/AiShoppingCard";
import { aiChecksOf } from "@/lib/ai-ready-account";
import { hasAccess, isAudit } from "@/lib/access";
import { currencyOf } from "@/lib/currency";
import { acctLabel } from "@/lib/health";
import { hireUrl, upgradeUrl } from "@/lib/paywall";
import { can } from "@/lib/tier";

import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Products & profit · Rocco", robots: { index: false, follow: false } };

/** What each product really makes, product costs, and listing work (keywords, issues, A+). */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string; kit?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const data = account ? ws.amazon?.products?.[account.id] : undefined;
  // The free first look sees products and profit too (Dec 7); writes there still answer 402 and open the hire sheet.
  const paid = hasAccess(ws) || isAudit(ws);
  // "Put your kit live" (lib/launch-kit.ts): a launch kit the seller linked to a product in this account.
  const kit = sp.kit && account ? (ws.launchKits ?? []).find((k) => k.id === sp.kit && k.live?.account === account.id) : undefined;
  const kitCopy = kit ? ((kit.copy?.title || kit.copy?.bullets?.length) ? kit.copy : (ws.reviews ?? []).find((r) => r.sku === kit.studioSku)?.copy) : undefined;
  return (
    <section className="ps-page">
      <h1>Products &amp; profit</h1>
      <p className="hello-lede">What each product really made in the last 30 days, and the listing work that helps it sell.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/products?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {paid && kit?.live && kitCopy && can(ws, "listings_copy") && <KitLive token={token} account={account!.id} sku={kit.live.sku} name={kit.name} copy={kitCopy} hire={isAudit(ws) ? hireUrl(ws) : undefined} images={`/w/${token}/images?account=${account!.id}&sku=${encodeURIComponent(kit.live.sku)}`} />}
      {!paid ? (
        <p><a className="btn" href={hireUrl(ws)}>Hire Rocco to see profit per product</a></p>
      ) : !account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>.</p>
      ) : !data?.items.length ? (
        <div className="rd-empty"><b>Profit per product fills in after the next data pull.</b><span>It needs the profit table switched on in DataDoe (Settings → Data → &ldquo;Profit by SKU &amp; Date&rdquo;). Then tap Check connection now on your Rocco page, or wait for tomorrow morning&apos;s pull.</span></div>
      ) : (
        <>
          <ProductsStudio token={token} account={{ id: account.id, name: account.name, country: account.country }} items={data.items} at={data.at} sym={currencyOf(account.country).symbol.trim()} listings={can(ws, "listings_copy")} ads={can(ws, "ads")} launches={(ws.amazon?.launches ?? []).filter((l) => l.account === account.id)} comps={(ws.amazon?.competitorCampaigns ?? []).filter((l) => l.account === account.id)} upgrade={upgradeUrl(ws)} hire={isAudit(ws) ? hireUrl(ws) : undefined} />
          <AiShoppingCard token={token} account={account.id} products={data.items.slice(0, 50).map((p) => ({ sku: p.sku, asin: p.asin, title: p.title }))} initial={aiChecksOf(ws, account.id)} canWrite={hasAccess(ws) && !isAudit(ws) && can(ws, "listings_copy")} upgrade={isAudit(ws) ? hireUrl(ws) : upgradeUrl(ws)} />
        </>
      )}
    </section>
  );
}
