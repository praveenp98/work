import { loadWorkspaceForPage } from "@/lib/workspace-page";
import { basisOf } from "@/lib/savings";
import { PRICE } from "@/lib/pricing";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarList, IssueList, LineChart, Stat, type Series } from "@/components/charts/Charts";
import { getPriceState } from "@/lib/payments";
import { hireUrl } from "@/lib/paywall";
import { hasAccess, isAudit } from "@/lib/access";
import { dollars } from "@/lib/pricing";
import { getStore } from "@/lib/store";
import type { Snapshot } from "@/lib/store/types";
import { brandSettings, buildBrief } from "@/lib/workspace";
import { previousPeriod, totals, type Totals } from "@/lib/daily";
import { asRange, bucketDays, buckets, ctr, organicShare, RANGES, ratioPoints, sumPoints, windowOf } from "@/lib/trends";
import { acctLabel } from "@/lib/health";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rocco analytics", robots: { index: false, follow: false } };

const $ = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
const pct = (n: number) => `${Math.round(n)}%`;
const num = (s: Snapshot, k: string) => Number(s.stats[k] ?? 0);

function delta(cur?: Snapshot, prev?: Snapshot | null, k?: string, fmt: (n: number) => string = $, lowerIsGood = false) {
  if (!cur || !prev || !k) return { text: null, good: null };
  const d = num(cur, k) - num(prev, k);
  if (!d) return { text: "no change vs last check", good: null };
  return { text: `${d > 0 ? "▲" : "▼"} ${fmt(Math.abs(d))} vs last check`, good: lowerIsGood ? d < 0 : d > 0 };
}

/** Pro analytics: trends across every check Rocco has run, results of every change, stock and listing health. */
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ r?: string; account?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const store = getStore();
  if (!store) notFound();
  const ws = await loadWorkspaceForPage(store, token);
  if (!ws) notFound();
  const [snaps, actions, brief, price] = await Promise.all([store.listSnapshots(ws.id, { limit: 200 }), store.listActions(ws.id, { limit: 500 }), buildBrief(store, ws), getPriceState()]);
  const brand = brief.perBrand[0]?.brand ?? "main";
  const target = brandSettings(ws, brand).targetAcos * 100;
  const of = (kind: string) => snaps.filter((s) => s.kind === kind && s.brand === brand).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const st = of("sp_search_term"), biz = of("business_report"), inv = of("inventory"), lh = of("listing_health");
  const last = st.at(-1), prev = st.at(-2) ?? null;
  const worked = actions.filter((a) => a.status === "worked" && (a.result?.savedEstimate ?? 0) > 0).sort((a, b) => (b.result!.savedEstimate ?? 0) - (a.result!.savedEstimate ?? 0));
  const pro = hasAccess(ws) || isAudit(ws); // the free first look sees every chart (Dec 7)

  // Trends come from the stored daily numbers (sales, sessions, units, ads, profit per day), bucketed by range,
  // not from per-check 30-day snapshots (those barely move day to day, so the lines looked flat).
  const accounts = ws.amazon?.accounts ?? [];
  const account = accounts.find((a) => a.id === sp.account) ?? accounts.find((a) => a.name === brand) ?? accounts[0];
  const daily = account ? ws.amazon?.daily?.[account.id] : undefined;
  const range = asRange(sp.r);
  const win = daily ? windowOf(daily, range) : null;
  const bs = daily && win ? buckets(daily, win.from, win.to, bucketDays(range)) : [];
  const cur: Totals | null = daily && win ? totals(daily, win.from, win.to) : null;
  const prevWin = win ? previousPeriod(win.from, win.to) : null;
  const prevT: Totals | null = daily && prevWin ? totals(daily, prevWin.from, prevWin.to) : null;
  const hasPrev = !!prevT && prevT.days >= Math.min(range, 7);
  const per = bucketDays(range) === 1 ? "per day" : bucketDays(range) === 7 ? "per week" : "per 2 weeks";
  const ch = (a: number | null | undefined, b: number | null | undefined, fmt: (n: number) => string, lowerIsGood = false, pts = false) => {
    if (!hasPrev || a == null || b == null) return { delta: null, good: null };
    const d = pts ? a - b : b ? (a - b) / Math.abs(b) : 0;
    if (Math.abs(d) < (pts ? 0.05 : 0.005)) return { delta: `flat vs previous ${range} days`, good: null };
    return { delta: `${d > 0 ? "▲" : "▼"} ${pts ? fmt(Math.abs(d)) : `${Math.round(Math.abs(d) * 100)}%`} vs previous ${range} days`, good: lowerIsGood ? d < 0 : d > 0 };
  };
  const p1 = (n: number) => `${n.toFixed(1)}%`;
  const trendCharts = bs.length >= 2 ? (
    <>
      <LineChart title="Sales" caption={`${per} · total, from ads, and profit after fees, ads and product cost`} series={[
        { name: "Total sales", color: "var(--series-2)", points: sumPoints(bs, (t) => t.sales) },
        { name: "Ad sales", color: "var(--series-1)", points: sumPoints(bs, (t) => t.adSales) },
        ...(bs.some((b) => b.t.hasProfit) ? [{ name: "Profit", color: "var(--series-3)", points: sumPoints(bs, (t) => t.profit) }] : []),
      ]} format={$} />
      <LineChart title="Listing conversion rate" caption={`${per} · units ordered ÷ sessions, all traffic`} series={[{ name: "Conversion", color: "var(--series-1)", points: ratioPoints(bs, (t) => t.conv) }]} format={p1} />
      <LineChart title="Sessions" caption={`${per} · visits to your product pages`} series={[{ name: "Sessions", color: "var(--series-2)", points: sumPoints(bs, (t) => t.sessions) }]} format={(n) => Math.round(n).toLocaleString("en-US")} integer />
      <LineChart title="ACoS and TACoS" caption={`${per} · ad spend ÷ ad sales, and ÷ all sales`} series={[
        { name: "ACoS", color: "var(--series-1)", points: ratioPoints(bs, (t) => t.acos) },
        { name: "TACoS", color: "var(--series-2)", points: ratioPoints(bs, (t) => t.tacos) },
      ]} format={pct} target={{ value: target, label: `target ACoS ${Math.round(target)}%` }} />
      <LineChart title="Organic share of sales" caption={`${per} · sales that didn't come from an ad click; rising means ads are building rank`} series={[{ name: "Organic", color: "var(--series-2)", points: ratioPoints(bs, organicShare) }]} format={pct} />
      <LineChart title="Cost per click" caption={`${per} · what each ad click costs`} series={[{ name: "CPC", color: "var(--series-1)", points: ratioPoints(bs, (t) => t.cpc, 1) }]} format={(n) => `$${n.toFixed(2)}`} />
      <LineChart title="Ad click-through rate" caption={`${per} · clicks ÷ impressions`} series={[{ name: "CTR", color: "var(--series-2)", points: ratioPoints(bs, ctr) }]} format={(n) => `${n.toFixed(2)}%`} />
    </>
  ) : null;

  if (!snaps.length && bs.length < 2) {
    return (
      <section className="start-page">
        <h1>Analytics fill in after your first check.</h1>
        <p className="hello-lede">Charts start with my first data pull after you connect Amazon. Every morning adds a point.</p>
        <Link className="btn" href={`/w/${token}`}>Back to today&apos;s work</Link>
      </section>
    );
  }

  const spendSales: Series[] = [
    { name: "Ad spend", color: "var(--series-1)", points: st.map((s) => ({ x: s.createdAt, y: num(s, "spend") })) },
    { name: "Ad sales", color: "var(--series-2)", points: st.map((s) => ({ x: s.createdAt, y: num(s, "sales") })) },
  ];

  const charts = (
    <>
      {trendCharts}
      {!trendCharts && st.length > 0 && <LineChart title="Ad spend and ad sales" caption="per check, last 30 days of data each" series={spendSales} format={$} />}
      {!trendCharts && st.length > 0 && <LineChart title="ACoS vs your target" series={[{ name: "ACoS", color: "var(--series-1)", points: st.map((s) => ({ x: s.createdAt, y: num(s, "acosPct") })) }]} format={pct} target={{ value: target, label: `target ${Math.round(target)}%` }} />}
      {st.length > 0 && <LineChart title="Wasted ad spend" caption="search terms spending with no sales, per month · one point per daily check" series={[{ name: "Waste", color: "var(--series-1)", points: st.map((s) => ({ x: s.createdAt, y: num(s, "leakMonthly") })) }]} format={$} />}
      {!trendCharts && biz.length > 0 && <LineChart title="Conversion rate" caption="all sessions, from the Business Report" series={[{ name: "Conversion", color: "var(--series-1)", points: biz.map((s) => ({ x: s.createdAt, y: num(s, "conversionPct") })) }]} format={(n) => `${n.toFixed(1)}%`} />}
      {worked.length > 0 && <BarList title="What each change did" caption="judged after 14+ days and enough clicks (a blocked search: 7 days) · (est.) = spend avoided at the old daily rate, the rest is measured before/after" rows={worked.slice(0, 10).map((a) => ({ label: `${a.code} · ${a.proposal.target.slice(0, 28)}${basisOf(a) === "estimated" ? " (est.)" : ""}`, value: a.result!.savedEstimate ?? 0 }))} format={(n) => $(n)} />}
      {inv.length > 0 && <LineChart title="SKUs at risk of running out" caption="within 2 weeks" series={[{ name: "At risk", color: "var(--series-1)", points: inv.map((s) => ({ x: s.createdAt, y: num(s, "atRisk") })) }]} format={(n) => String(Math.round(n))} integer />}
      {lh.at(-1)?.extra?.findings?.length ? <IssueList title="Listings not selling" caption={`as of ${lh.at(-1)!.createdAt.slice(0, 10)} · fix in Seller Central, pause their ads`} rows={lh.at(-1)!.extra!.findings!.slice(0, 8).map((f) => ({ label: f.title.split(":")[0], note: `${f.title.split(":").slice(1).join(":").trim()} · ${f.detail.split(" Fix it")[0]}` }))} /> : null}
    </>
  );

  return (
    <>
      <div className="ana-head">
        <span className="eyebrow">{brand} · {pro ? "Pro analytics" : "Analytics preview"}</span>
        <h1>How your account is moving.</h1>
        <p className="muted">{win ? <>{new Date(win.from).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} to {new Date(win.to).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}, from Amazon via DataDoe. The last 2 days are left out while orders ship.</> : <>{snaps.length} check{snaps.length === 1 ? "" : "s"} since {new Date(ws.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.</>} <Link href={`/w/${token}`}>Back to today</Link></p>
        {accounts.length > 1 && <nav className="rd-tabs" aria-label="Accounts">{accounts.map((a) => <Link key={a.id} href={`/w/${token}/analytics?account=${a.id}&r=${range}`} className={a.id === account?.id ? "on" : ""}>{acctLabel(a)}</Link>)}</nav>}
        {daily && <nav className="rd-tabs ana-range" aria-label="Date range">{RANGES.map((r) => <Link key={r} href={`/w/${token}/analytics?r=${r}${account ? `&account=${account.id}` : ""}`} className={r === range ? "on" : ""}>{r === 365 ? "1 year" : `${r} days`}</Link>)}</nav>}
      </div>
      {cur && cur.days > 0 ? (
      <div className="kpis">
        <Stat label={`Sales (${range}d)`} value={$(cur.sales)} {...ch(cur.sales, prevT?.sales, $)} />
        {cur.hasProfit && <Stat label={`Profit (${range}d)`} value={$(cur.profit)} {...ch(cur.profit, prevT?.hasProfit ? prevT.profit : null, $)} />}
        {cur.conv !== null && <Stat label="Conversion rate" value={p1(cur.conv * 100)} {...ch(cur.conv * 100, prevT?.conv != null ? prevT.conv * 100 : null, (n) => `${n.toFixed(1)} pts`, false, true)} />}
        {cur.tacos !== null && <Stat label="TACoS" value={pct(cur.tacos * 100)} {...ch(cur.tacos * 100, prevT?.tacos != null ? prevT.tacos * 100 : null, (n) => `${n.toFixed(1)} pts`, true, true)} />}
        {cur.acos !== null && <Stat label={`ACoS · target ${Math.round(target)}%`} value={pct(cur.acos * 100)} {...ch(cur.acos * 100, prevT?.acos != null ? prevT.acos * 100 : null, (n) => `${n.toFixed(1)} pts`, true, true)} />}
        <Stat label="Saved, measured" value={$(brief.savedMeasured)} delta={`${brief.savedEstimated ? `+ ~${$(brief.savedEstimated)} spend avoided (est.) · ` : ""}${brief.totals.worked}/${brief.totals.applied} changes worked`} />
      </div>
      ) : (
      <div className="kpis">
        {last && <Stat label="Ad spend (30d)" value={$(num(last, "spend"))} {...(({ text, good }) => ({ delta: text, good }))(delta(last, prev, "spend", $, true))} />}
        {last && <Stat label="Ad sales (30d)" value={$(num(last, "sales"))} {...(({ text, good }) => ({ delta: text, good }))(delta(last, prev, "sales"))} />}
        {last && <Stat label={`ACoS · target ${Math.round(target)}%`} value={pct(num(last, "acosPct"))} {...(({ text, good }) => ({ delta: text, good }))(delta(last, prev, "acosPct", pct, true))} />}
        {last && <Stat label="Wasted spend / mo" value={$(num(last, "leakMonthly"))} {...(({ text, good }) => ({ delta: text, good }))(delta(last, prev, "leakMonthly", $, true))} />}
        <Stat label="Saved, measured" value={$(brief.savedMeasured)} delta={`${brief.savedEstimated ? `+ ~${$(brief.savedEstimated)} spend avoided (est.) · ` : ""}${brief.totals.worked}/${brief.totals.applied} changes worked`} />
      </div>
      )}
      {pro ? <div className="ana-grid">{charts}</div> : (
        <div className="ana-lock">
          <div className="ana-grid" aria-hidden>{charts}</div>
          <div className="ana-lock-card">
            <h2>Pro analytics</h2>
            <p>Every trend across every check, what each change saved, stock and listing health over time. For every brand you run.</p>
            <a className="btn" href={hireUrl(ws)}>Hire Rocco · {PRICE.from}</a>
            <p className="fine">{PRICE.line} Unlocks the moment you pay.</p>
          </div>
        </div>
      )}
    </>
  );
}
