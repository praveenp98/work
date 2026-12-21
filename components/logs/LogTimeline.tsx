import Link from "next/link";
import { PutBackButton } from "@/components/dash/PutBackButton";
import { hasAccess } from "@/lib/access";
import { loadLog } from "@/lib/change-log";
import { logQuery, logSearch, logSince, type LogParams } from "@/lib/log-query";
import { putBackPlan } from "@/lib/log-putback";
import type { LogRow } from "@/lib/rules/log-merge";
import { AREAS, areaLabel } from "@/lib/rules/log-types";
import { atNight, filterRows, GROUPS, groupRows, hurt, impactOf, impactText, isBig, resultLabel, SORTS, sortRows, summarize, toolKey, toolLabel, tzOf, type AccountLite } from "@/lib/rules/log-view";
import type { Store, Workspace } from "@/lib/store/types";
import { tierOf } from "@/lib/tier";

/**
 * Rocco Logs on the change log page (server-rendered, filters are a plain GET form so links can be shared):
 * agency rollup, alerts, then every change from every source with filters, sorts, groups and downloads.
 * "Put it back" only for paid teams, and only for changes Amazon recorded with the old value.
 */
const MAX_ROWS = 300;
const SOURCES = [
  { k: "", label: "Every source" }, { k: "rocco", label: "Rocco" }, { k: "reported", label: "Reported by a tool" },
  { k: "outside", label: "Outside Rocco (no tool claimed it)" }, { k: "amazon_history", label: "Amazon's ads history" }, { k: "snapshot_diff", label: "Amazon snapshots (listings, ads settings, promotions, A+)" },
];
const RESULTS = [{ k: "", label: "Any result" }, { k: "measuring", label: "Being checked" }, { k: "worked", label: "Worked" }, { k: "no_effect", label: "No effect" }, { k: "worse", label: "Worse" }, { k: "not_enough_data", label: "More data needed" }, { k: "reverted", label: "Undone" }];

function stamp(iso: string, country?: string, withDate = true) {
  return new Intl.DateTimeFormat("en-US", { ...(withDate ? { month: "short", day: "numeric" } : {}), hour: "numeric", minute: "2-digit", timeZone: tzOf(country) }).format(new Date(iso));
}
const who = (r: LogRow) => (r.source === "rocco" ? "rocco" : r.outside ? "outside" : "reported");

/** Where an observed change came from, in plain words. */
function sourceText(r: LogRow): string {
  const feed = r.raw?.feed;
  if (feed === "ads_settings") return "from Amazon's ads settings, checked about every 2 days";
  if (feed === "promotions") return "from Amazon's promotion history";
  if (feed === "branded_content") return "from Amazon's listing change notice";
  if (feed === "aplus") return "from the weekly A+ check";
  return r.source === "snapshot_diff" ? "from the listing snapshot" : "from Amazon's ads history";
}

/** When: exact for history and notices; for snapshots "seen between" the two checks (or "seen" for the daily one). */
function timeText(r: LogRow, country?: string): { text: string; title?: string } {
  if (r.source !== "snapshot_diff") return { text: stamp(r.at, country) };
  if (typeof r.raw?.changedAt === "string") return { text: stamp(r.raw.changedAt, country), title: "Exact time from Amazon's listing change notice" };
  if (typeof r.raw?.seenFrom === "string") return { text: `seen between ${stamp(r.raw.seenFrom, country)} and ${stamp(r.at, country)}`, title: "Amazon's data is checked, not streamed: the change happened between these two checks" };
  return { text: `seen ${stamp(r.at, country)}`, title: "Seen in the daily listing snapshot (the change happened before this)" };
}

function Row({ r, acc, many, token, paid, daily }: { r: LogRow; acc?: AccountLite; many: boolean; token: string; paid: boolean; daily?: Parameters<typeof impactOf>[1] }) {
  const night = atNight(r, acc?.country);
  const big = isBig(r);
  const impact = r.source !== "rocco" && r.confirmed ? impactOf(r.at, daily) : null;
  const canPut = paid && r.source !== "rocco" && !!r.observedId && !("error" in putBackPlan(r, acc?.country ?? "US"));
  return (
    <li className={`lg-row lg-${who(r)}`}>
      <div className="lg-meta">
        <time dateTime={r.at} title={timeText(r, acc?.country).title}>{timeText(r, acc?.country).text}</time>
        {many && acc && <span className="lg-acc">{acc.name}</span>}
        <span className="lg-area">{areaLabel(r.area)}</span>
        <span className={`lg-by lg-by-${who(r)}`}>{toolLabel(r)}</span>
        {night && <span className="lg-flag">at night</span>}
        {big && <span className="lg-flag">big change</span>}
      </div>
      <p className="lg-what"><b>{r.entity}</b>{r.campaign && r.campaign !== r.entity ? <> in “{r.campaign}”</> : null}{(r.from || r.to) && <span className="lg-move"> {r.from && r.to ? <>{r.from} → {r.to}</> : r.to ? <>→ {r.to}</> : <>{r.from} → –</>}</span>}</p>
      <p className="fine lg-sub">
        {r.who && <>by {r.who} · </>}
        {r.why && <>why: {r.why} · </>}
        {r.result && <>result: {resultLabel(r.result)} · </>}
        {r.confirmed ? (r.source === "rocco" || r.source === "reported" ? "seen in Amazon's data" : sourceText(r)) : "not yet seen in Amazon's data"}
        {impact && <> · <span className={hurt(impact) ? "lg-hurt" : ""}>{impactText(impact)} (the whole account, not only this change)</span></>}
      </p>
      {canPut && <PutBackButton token={token} id={r.id} />}
    </li>
  );
}

export async function LogTimeline({ store, ws, token, sp }: { store: Store; ws: Workspace; token: string; sp: Record<string, string | undefined> }) {
  const accounts: AccountLite[] = (ws.amazon?.accounts ?? []).map((a) => ({ id: a.id, name: a.name, country: a.country }));
  if (!accounts.length) return (
    <div className="lg-box">
      <h2 className="log-h">Every change, every tool</h2>
      <p className="muted">Connect your Amazon (free, read-only) and Rocco shows the last year of changes Amazon recorded in your ads, then logs every change from then on, whichever tool makes it.</p>
    </div>
  );
  const { filter, sort, group, params } = logQuery(sp);
  const all = await loadLog(store, ws, { since: logSince(filter) });
  const daily = (id: string) => ws.amazon?.daily?.[id];
  const rows = sortRows(filterRows(all, filter, accounts), sort, daily);
  const many = accounts.length > 1;
  const agency = many || tierOf(ws) === "agency";
  const paid = hasAccess(ws);
  const sum = summarize(all, accounts, { days: 7, daily });
  const tools = [...new Set(all.map(toolKey))].sort();
  const markets = [...new Set(accounts.map((a) => a.country))];
  const groups = groupRows(rows.slice(0, MAX_ROWS), group, accounts);
  const filtered = Object.keys(params).some((k) => k !== "lsort" && k !== "group");
  const dl = (ext: string) => `/w/${token}/log.${ext}${logSearch(params)}`;
  const base = `/w/${token}/log`;
  const sel = (name: keyof LogParams, list: { k: string; label: string }[], label: string) => (
    <label className="lg-field"><span>{label}</span><select name={name} defaultValue={params[name] ?? ""}>{list.map((o) => <option key={o.k} value={o.k}>{o.label}</option>)}</select></label>
  );
  const accById = (id: string) => accounts.find((a) => a.id === id);

  return (
    <div className="lg">
      {agency && (
        <section className="lg-box" aria-labelledby="lg-agency">
          <h2 className="log-h" id="lg-agency">All accounts, last 7 days</h2>
          <div className="lg-scroll">
            <table className="lg-table">
              <thead><tr><th>Account</th><th>Changes</th><th>Rocco</th><th>Reported</th><th>Outside Rocco</th><th>Got worse after</th><th>Alerts</th><th>Last change</th><th>Client report</th></tr></thead>
              <tbody>{sum.accounts.map((a) => (
                <tr key={a.accountId}>
                  <td><Link href={`${base}${logSearch({ account: a.accountId })}`}>{a.name}</Link> <span className="fine">{a.country}</span></td>
                  <td>{a.total}</td><td>{a.rocco}</td><td>{a.reported}</td>
                  <td>{a.outside ? <Link href={`${base}${logSearch({ account: a.accountId, src: "outside" })}`}>{a.outside}</Link> : 0}</td>
                  <td>{a.hurt}</td><td>{a.alerts ? <b>{a.alerts}</b> : 0}</td>
                  <td className="fine">{a.last ? stamp(a.last, a.country) : "–"}</td>
                  <td><Link href={`${base}/report?account=${encodeURIComponent(a.accountId)}`}>Report</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="fine">“Got worse after” = Rocco&apos;s own verdict, or for other changes, the whole account&apos;s sales fell 15%+ and ACoS rose 5+ points in the 7 days after. A hint to look, not proof.</p>
        </section>
      )}

      {sum.alerts.length > 0 && (
        <section className="lg-box lg-alerts" aria-labelledby="lg-alerts">
          <h2 className="log-h" id="lg-alerts">Look at these ({sum.alerts.length})</h2>
          <ul>{sum.alerts.slice(0, 12).map((a) => <li key={a.rowId}><span className="lg-flag">{a.kind === "night" ? "at night" : a.kind}</span> {a.text}</li>)}</ul>
        </section>
      )}

      <section aria-labelledby="lg-all">
        <h2 className="log-h" id="lg-all">Every change, every tool</h2>
        <form className="lg-filters" action={base} method="get">
          {many && sel("account", [{ k: "", label: "Every account" }, ...accounts.map((a) => ({ k: a.id, label: a.name }))], "Account")}
          {markets.length > 1 && sel("market", [{ k: "", label: "Every marketplace" }, ...markets.map((m) => ({ k: m, label: m }))], "Marketplace")}
          {sel("area", [{ k: "", label: "Every kind" }, ...AREAS.map((a) => ({ k: a.id, label: a.label }))], "What")}
          {sel("src", SOURCES, "Source")}
          {tools.length > 1 && sel("tool", [{ k: "", label: "Every tool" }, ...tools.map((t) => ({ k: t, label: t }))], "Tool")}
          {sel("result", RESULTS, "Result")}
          <label className="lg-field"><span>Person</span><input name="who" defaultValue={params.who ?? ""} placeholder="Name" maxLength={80} /></label>
          <label className="lg-field"><span>From</span><input type="date" name="from" defaultValue={params.from ?? ""} /></label>
          <label className="lg-field"><span>To</span><input type="date" name="to" defaultValue={params.to ?? ""} /></label>
          <label className="lg-field lg-wide"><span>Search</span><input type="search" name="lq" defaultValue={params.lq ?? ""} placeholder="Keyword, campaign, SKU, ASIN, why…" maxLength={80} /></label>
          {sel("lsort", SORTS.map((x) => ({ k: x.k === "new" ? "" : x.k, label: x.label })), "Sort")}
          {sel("group", GROUPS.map((x) => ({ k: x.k === "none" ? "" : x.k, label: x.label })), "Group by")}
          <label className="lg-check"><input type="checkbox" name="night" value="1" defaultChecked={!!filter.night} /> At night (midnight–6 am, marketplace time)</label>
          <label className="lg-check"><input type="checkbox" name="big" value="1" defaultChecked={!!filter.big} /> Big changes only</label>
          <div className="lg-actions"><button className="btn small">Show</button>{filtered && <Link className="linkbtn" href={base}>Clear</Link>}</div>
        </form>
        <p className="fine">{rows.length} of {all.length} change{all.length === 1 ? "" : "s"}{filtered ? " match" : " in the last year"}{rows.length > MAX_ROWS ? `; showing the first ${MAX_ROWS}, download for the rest` : ""}. Download {filtered ? "these" : "all"}: <a href={dl("csv")}>CSV</a> · <a href={dl("json")}>JSON</a> · <a href={dl("md")}>Markdown (for any AI)</a></p>

        {!rows.length ? <p className="muted">{all.length ? <>No changes match. <Link href={base}>Show all</Link></> : "Nothing logged yet. Amazon's ads history and the listing snapshot come in with the next daily pull."}</p> : groups.map((g) => (
          <div key={g.key} className="lg-group">
            {g.label && <h3 className="lg-gh">{g.label} <span className="fine">{g.rows.length}</span></h3>}
            <ul className="lg-list">{g.rows.map((r) => <Row key={r.id} r={r} acc={accById(r.accountId)} many={many} token={token} paid={paid} daily={daily(r.accountId)} />)}</ul>
          </div>
        ))}

        <details className="lg-limits">
          <summary>Where this comes from, and what it can miss</summary>
          <ul>
            <li><b>Rocco</b>: every change Rocco made, who approved it and the result.</li>
            <li><b>Reported</b>: changes other tools told Rocco about, from Claude or ChatGPT (with the project instructions) or Claude Code (with the hook). Best effort: a tool that wasn&apos;t asked to report won&apos;t. <Link href="/logs/setup">Set it up</Link>.</li>
            <li><b>Amazon&apos;s ads change history</b>, pulled every day: bids, budgets, on/off and new campaigns, ad groups, keywords and targets in Sponsored Products and Sponsored Brands, whoever made them, with the exact time.</li>
            <li><b>Amazon&apos;s ads settings</b>, checked about every 2 days (large target lists weekly): budgets, on/off, bids, placements and names for Sponsored Products, Brands <i>and Display</i>. Amazon&apos;s history leaves Sponsored Display out, so this is where those changes come from. The exact time isn&apos;t known, only &ldquo;seen between&rdquo; two checks, and two changes between checks show as one. When the history has the same change, the history row is shown.</li>
            <li><b>Daily listing snapshot</b>: title, bullets, backend search terms, description, price and status, compared once a day. Two changes on the same day show as one.</li>
            <li><b>Amazon&apos;s listing change notices</b> (title, bullets, description and images, within about 2 hours, Brand Registry ASINs only), once the table is switched on in DataDoe. They give the exact time and catch image changes.</li>
            <li><b>Coupons and promotions</b>: each new version Amazon stores (discount, dates, budget, products). A change to status alone doesn&apos;t make a new version, and promotions from before the account was connected aren&apos;t there.</li>
            <li><b>A+</b>, checked once a week: which A+ page is live on each product (up to 50 per account). It shows that the A+ changed and in which week, not what changed on the page.</li>
            <li>A change Amazon recorded that no tool claimed shows as <b>outside Rocco</b>: Seller Central, an app, a teammate or a VA.</li>
          </ul>
        </details>
      </section>
    </div>
  );
}
