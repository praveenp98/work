import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiDetailsCard } from "@/components/ai-ready/AiDetailsCard";
import { AiShoppingCard } from "@/components/ai-ready/AiShoppingCard";
import { aiChecksOf } from "@/lib/ai-ready-account";
import { hasAccess, isAudit } from "@/lib/access";
import { acctLabel } from "@/lib/health";
import { hireUrl, upgradeUrl } from "@/lib/paywall";
import { getStore } from "@/lib/store";
import { can } from "@/lib/tier";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI shopping · Rocco", robots: { index: false, follow: false } };

/**
 * AI shopping readiness per product (Dec 22): 1. product details AI reads (catalog fields, lib/ai-details.ts),
 * 2. the questions shoppers ask AI (listing text, lib/ai-ready.ts). Reads are open to paying teams and the free first
 * look; filling details and new bullets need a plan with listing changes, always after the seller's yes, with Undo.
 */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const items = account ? ws.amazon?.products?.[account.id]?.items ?? [] : [];
  const products = items.slice(0, 50).map((p) => ({ sku: p.sku, asin: p.asin, title: p.title }));
  const paid = hasAccess(ws) || isAudit(ws);
  const canWrite = hasAccess(ws) && !isAudit(ws) && can(ws, "listings_copy");
  const upgrade = isAudit(ws) ? hireUrl(ws) : upgradeUrl(ws);
  const details = account ? Object.values(ws.amazon?.aiDetails?.[account.id] ?? {}) : [];
  return (
    <section className="ps-page">
      <h1>AI shopping</h1>
      <p className="hello-lede">More shoppers ask an AI assistant what to buy. It answers from your product&apos;s details on Amazon and from your listing&apos;s words. Rocco checks both, product by product, and fixes what&apos;s missing with you. Rocco can&apos;t see or promise how any assistant ranks you; it makes sure the facts are there to find.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/ai-shopping?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {!paid ? (
        <p><a className="btn" href={hireUrl(ws)}>Connect Amazon to check your products</a></p>
      ) : !account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>.</p>
      ) : !products.length ? (
        <div className="rd-empty"><b>Your products show here after the next data pull.</b><span>It needs the profit table switched on in DataDoe (Settings → Data → &ldquo;Profit by SKU &amp; Date&rdquo;). Then tap Check connection now on your Rocco page, or wait for tomorrow morning&apos;s pull.</span></div>
      ) : (
        <>
          <AiDetailsCard token={token} account={account.id} products={products} initial={details} canWrite={canWrite} upgrade={upgrade} />
          <AiShoppingCard token={token} account={account.id} products={products} initial={aiChecksOf(ws, account.id)} canWrite={canWrite} upgrade={upgrade} />
        </>
      )}
    </section>
  );
}
