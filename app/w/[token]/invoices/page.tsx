import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceVault } from "@/components/dash/InvoiceVault";
import { hasAccess } from "@/lib/access";
import { acctLabel } from "@/lib/health";
import { AMAZON_INVOICE_RULES, SELLER_CENTRAL_STEPS } from "@/lib/invoice-pack";
import { hireUrl } from "@/lib/paywall";
import { getStore } from "@/lib/store";
import { can, tierOf } from "@/lib/tier";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invoice vault · Rocco", robots: { index: false, follow: false } };

/** Invoice vault (lib/invoices.ts): every paid plan. Nothing here changes the Amazon account. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const ok = hasAccess(ws) && can(ws, "invoices");
  const products = account ? (ws.amazon?.products?.[account.id]?.items ?? []).filter((p) => p.asin).map((p) => ({ asin: p.asin, title: p.title || p.sku })) : [];
  const unique = [...new Map(products.map((p) => [p.asin, p])).values()];
  return (
    <section className="ps-page">
      <h1>Invoice vault</h1>
      <p className="hello-lede">Keep every supplier invoice and receipt in one place. Rocco reads each one, matches it to your ASINs and shows where you&apos;re short, so when Amazon asks for invoices you download one ready file and upload it.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/invoices?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {!ok ? (
        <p><a className="btn" href={hireUrl(ws)}>{tierOf(ws) === "reseller" ? "Start Rocco Reseller" : "Hire Rocco"} to keep your invoices ready</a></p>
      ) : !account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>. Rocco matches invoices to the products in your account.</p>
      ) : (
        <InvoiceVault token={token} account={account.id} products={unique} steps={SELLER_CENTRAL_STEPS} rules={AMAZON_INVOICE_RULES} />
      )}
      <p className="fine">Rocco never logs into your supplier or retailer accounts and never asks for those passwords. Files stay private to your team until you delete them.</p>
    </section>
  );
}
