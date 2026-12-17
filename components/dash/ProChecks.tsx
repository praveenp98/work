"use client";
import { useState } from "react";
import type { ProView } from "@/lib/pro-tactics";

const RANK = { high: 0, medium: 1, low: 2, win: 3 } as Record<string, number>;
const days = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

/**
 * Weekly pro checks (lib/pro-tactics.ts): what the six deeper checks found, plus what they couldn't run on.
 * Jobs from them are already in Today's work; this card is the "why" and the gaps (SQP switched off in DataDoe).
 */
export function ProChecks({ view }: { view: ProView }) {
  const top = [...view.findings].sort((a, b) => (RANK[a.severity] ?? 9) - (RANK[b.severity] ?? 9) || b.valueMonthly - a.valueMonthly).slice(0, 4);
  const d = days(view.at);
  const missing = [
    !view.has.sqp && "Search Query Performance (organic share and keyword choice)",
    !view.has.childAds && "ads by variation (best child)",
    view.has.ba === false && "Brand Analytics search terms (searches to rank for)",
  ].filter(Boolean) as string[];
  const turnOn = [!view.has.sqp && "Search Query Performance", view.has.ba === false && "Brand Analytics"].filter(Boolean).join(" and ");
  return (
    <section className="rd-card rd-pro">
      <h3>Pro checks</h3>
      <p className="fine">Weekly deep look · {d === 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`}. Auto groups, brand defense, Sponsored Brands, variations{view.has.sqp ? ", organic overlap, keyword choice" : ""}{view.has.ba || view.has.suggested ? ", searches to rank for" : ""}.</p>
      {top.length ? (
        <ul className="rd-pro-list">
          {top.map((f, i) => <li key={i} className={`s-${f.severity}`}><b>{f.title}</b>{f.line && <span>{f.line}</span>}</li>)}
        </ul>
      ) : <p className="fine">Nothing unusual this week.</p>}
      {view.keywords && view.keywords.rows.length > 0 && <KeywordWatchList w={view.keywords} />}
      {missing.length > 0 && <p className="rd-pro-miss">Not checked yet: {missing.join("; ")}. {turnOn && `It needs ${turnOn} switched on in DataDoe.`}</p>}
    </section>
  );
}

const pct = (x?: number) => (x === undefined ? "–" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);
const ARROW = { up: "▲", down: "▼", steady: "■", new: "•" } as const;

/** Keyword watch: your share of each top search, week on week (lib/rules/keyword-watch.ts). Amazon gives no rank number. */
function KeywordWatchList({ w }: { w: NonNullable<ProView["keywords"]> }) {
  const [all, setAll] = useState(false);
  const rows = all ? w.rows : w.rows.slice(0, 6);
  return (
    <div className="kw-watch">
      <h4>Keyword watch <small>{w.source === "sqp" ? `your share of each search, latest week vs the ${w.weeks && w.weeks > 1 ? `${w.weeks - 1} before` : "weeks before"}` : "your ads' impressions, last 14 days vs the 14 before (switch on Search Query Performance in DataDoe for organic share)"}</small></h4>
      <ul>
        {rows.map((r) => (
          <li key={r.search} className={`kw-${r.trend}`}>
            <span className="kw-t" title={r.trend}>{ARROW[r.trend]}</span>
            <b>{r.search}</b>
            {r.source === "sqp"
              ? <small>seen {pct(r.imprShare)}{r.imprSharePrev !== undefined ? ` (was ${pct(r.imprSharePrev)})` : ""} · clicks {pct(r.clickShare)} · buys {pct(r.buyShare)}{r.volume ? ` · ${r.volume.toLocaleString()} searches` : ""}</small>
              : <small>{r.ad?.impressions.toLocaleString()} ad impressions{r.ad?.impressionsPrev ? ` (was ${r.ad.impressionsPrev.toLocaleString()})` : ""} · {r.ad?.clicks} clicks · {r.ad?.orders} orders</small>}
            <span className="kw-next">{r.next}</span>
          </li>
        ))}
      </ul>
      {w.rows.length > 6 && <button className="linkbtn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${w.rows.length}`}</button>}
    </div>
  );
}
