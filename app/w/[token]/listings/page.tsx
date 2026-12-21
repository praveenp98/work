import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingCalendar } from "@/components/dash/ListingCalendar";
import { hasAccess, isAudit } from "@/lib/access";
import { acctLabel } from "@/lib/health";
import { calProducts, monthsOf } from "@/lib/listing-calendar";
import { AddListings } from "@/components/dash/AddListings";
import { activeExtraListings } from "@/lib/accounts";
import { extraListingsUrl } from "@/lib/payments";
import { hireUrl, upgradeUrl } from "@/lib/paywall";
import { nextMoment, ownMoment, yearStrip } from "@/lib/rules/listing-calendar";
import { marketOf } from "@/lib/season";
import { getStore } from "@/lib/store";
import { can, LISTINGS } from "@/lib/tier";
import "../../../listings-cal.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Listing calendar · Rocco", robots: { index: false, follow: false } };

/** Listing calendar (docs/LISTING-CALENDAR.md): this month's listing plan for the best sellers, approve, Undo, results. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ account?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token) : null;
  if (!store || !ws) notFound();
  const accounts = (ws.amazon?.accounts ?? []).filter((a) => a.accountType !== "VENDOR");
  const account = accounts.find((a) => a.id === sp.account) ?? accounts[0];
  const now = new Date();
  const market = marketOf(account?.country);
  const paid = hasAccess(ws), audit = isAudit(ws);
  const listings = can(ws, "listings_copy");
  const months = account ? Object.values(monthsOf(ws, account.id)).sort((a, b) => b.at.localeCompare(a.at)) : [];
  const events = account ? ws.amazon?.listingEvents?.[account.id] ?? [] : [];
  const products = account ? (ws.amazon?.products?.[account.id]?.items ?? []).map((p) => ({ sku: p.sku, title: p.title || p.sku })).slice(0, 50) : [];
  const season = nextMoment(market, now);
  const mine = ownMoment(events.map((e) => ({ ...e, sku: undefined })), "", now);
  const moment = mine && (!season || mine.daysToStart <= season.daysToStart) ? mine : season;
  const past = account ? Object.fromEntries(Object.entries(ws.amazon?.listingPlanPast ?? {}).filter(([k]) => k.startsWith(`${account.id}:`)).map(([k, v]) => [k.slice(account.id.length + 1), v])) : {};
  return (
    <section className="lc-page">
      <h1>Listing calendar</h1>
      <p className="hello-lede">Each month Rocco plans your best sellers&apos; listings from what shoppers searched, timed to Amazon&apos;s sales, the holidays and your own events. Nothing goes live until you say yes, and Undo is one tap.</p>
      {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/listings?account=${a.id}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
      {!account ? (
        <p className="fine">Connect Amazon first: <Link href={`/w/${token}`}>your Rocco page</Link>.</p>
      ) : !listings ? (
        <div className="rd-empty"><b>The listing calendar comes with Rocco Listings and Hire Rocco.</b><span>Rocco Reseller covers listings you don&apos;t own. <a href={upgradeUrl(ws)}>See Hire Rocco</a>.</span></div>
      ) : !paid && !audit ? (
        <p><a className="btn" href={hireUrl(ws, ws.audit?.plan ?? "listings_annual")}>Start Rocco Listings to plan your listings every month</a></p>
      ) : (
        <ListingCalendar
          token={token}
          account={{ id: account.id, name: account.name }}
          strip={yearStrip(market, now, events)}
          moment={moment ?? null}
          events={events}
          products={products}
          canEditEvents={paid || audit}
          months={months}
          past={past}
          canApprove={paid}
          hire={audit ? hireUrl(ws) : undefined}
          hasProducts={!!ws.amazon?.products?.[account.id]?.items?.length}
          count={calProducts(ws, now)}
        />
      )}
      {account && listings && paid && <AddListings base={extraListingsUrl(ws.id, 1, ws.ownerEmail ?? ws.checkoutEmail)} planned={calProducts(ws, now)} extra={activeExtraListings(ws, now)} centsEach={LISTINGS.extraListingCents} />}
    </section>
  );
}
