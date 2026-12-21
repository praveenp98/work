import { fmtDate } from "@/lib/season";
import { PHASES, type CheckStatus, type KitArea, type KitBids, type KitStep, type ShipCheck } from "@/lib/launch-kit";
type KitProgress = ReturnType<typeof import("@/lib/launch-kit").kitProgress>;
import { DoneTick } from "./DoneTick";

const AREA: Record<KitArea, string> = { listing: "Listing", ads: "Ads", promo: "Coupon", reviews: "Reviews", season: "Season", check: "Check", stock: "Stock" };
const STATUS: Record<CheckStatus, string> = { block: "Fix first", warn: "Check", todo: "To do", done: "Done" };
const dayLabel = (d: number) => (d === 0 ? "Launch day" : `Day ${d}`);

/**
 * "Your first 90 days": the dated plan in four phases, grouped by day (server component; also the free /launch preview).
 * On a saved kit (`tick`), today is marked, steps can be ticked done, and past steps that aren't done say so.
 */
export function NinetyDays({ steps, today, done = [], tick }: { steps: KitStep[]; today?: number; done?: string[]; tick?: { token: string; kit: string } }) {
  const doneSet = new Set(done);
  return (
    <div className="lk-phases">
      {PHASES.map((ph) => {
        const inPhase = steps.filter((s) => s.day >= ph.from && s.day <= ph.to);
        if (!inPhase.length) return null;
        const days = [...new Set(inPhase.map((s) => s.day))];
        const now = today !== undefined && today >= ph.from && today <= ph.to;
        return (
          <section key={ph.id} className={`lk-phase${now ? " now" : ""}`}>
            <header><b>{ph.name}</b><span>Day {ph.from}–{ph.to}{now ? " · you are here" : ""}</span><p>{ph.goal}</p></header>
            <ol className="lk-days">
              {days.map((d) => {
                const list = inPhase.filter((s) => s.day === d);
                const state = today === undefined ? "" : d < today ? " past" : d === today ? " today" : "";
                return (
                  <li key={d} className={`lk-day${state}`}>
                    <div className="lk-when"><b>{dayLabel(d)}</b><span>{fmtDate(list[0].date)}{state === " today" ? " · today" : ""}</span></div>
                    <ul>
                      {list.map((s) => {
                        const isDone = doneSet.has(s.id);
                        const late = today !== undefined && s.day < today && !isDone;
                        return (
                          <li key={s.id} className={`lk-step lk-${s.area}${isDone ? " is-done" : ""}`}>
                            <span className="lk-tag">{AREA[s.area]}</span>
                            <div>
                              <b>{s.title}</b>
                              <p>{s.detail}</p>
                              <small>{s.rocco ? "Rocco does this after your yes, once Amazon is connected." : "You do this in Seller Central; Rocco reminds you."}{late ? " Not ticked yet." : ""}</small>
                              {tick && <DoneTick token={tick.token} kit={tick.kit} step={s.id} initial={isDone} />}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** "Before you ship": the checklist, blocks first. */
export function BeforeYouShip({ checks }: { checks: ShipCheck[] }) {
  return (
    <ul className="lk-checks">
      {checks.map((c) => (
        <li key={c.id} className={`lk-check lk-${c.status}`}>
          <span className="lk-status">{STATUS[c.status]}</span>
          <div><b>{c.title}</b><p>{c.detail}</p></div>
        </li>
      ))}
    </ul>
  );
}

/** The plan's numbers at a glance (top of the plan): the bid ceiling and where it comes from, budget, ACoS targets. */
export function PlanGlance({ bids, steps }: { bids: KitBids; steps: KitStep[] }) {
  const season = steps.find((s) => s.area === "season");
  return (
    <div className="lk-glance">
      <div><b>${bids.ceiling.toFixed(2)}</b><span>bid ceiling a click{bids.price ? ` (${bids.price.toFixed(2)} × ${Math.round(bids.cvr * 100)}% × ${Math.round(bids.launchAcos * 100)}%)` : ", add your price"}</span></div>
      <div><b>${bids.budget}/day</b><span>launch budget, split over two campaigns</span></div>
      <div><b>{Math.round(bids.launchAcos * 100)}% → {Math.round(bids.steadyAcos * 100)}%</b><span>target ACoS: launch, then from day 31</span></div>
      <div><b>{season ? fmtDate(season.date) : "None"}</b><span>{season ? season.title.replace(/^Day \d+: /, "") : "no gifting or sale day in your first 90 days"}</span></div>
    </div>
  );
}

/** On a saved kit: where the seller is today and the next three steps. */
export function WhereYouAre({ progress }: { progress: KitProgress }) {
  const p = progress;
  return (
    <div className="lk-now" role="status">
      <h3>{p.finished ? "Your first 90 days are done." : p.before ? `Launching in ${p.before} day${p.before > 1 ? "s" : ""}.` : `Day ${p.day} of 90: ${p.phase.name}.`}</h3>
      <p className="fine">{p.finished ? "From here the monthly listing calendar and the daily ad jobs carry on." : p.before ? "Use the time for the checklist below: barcodes, labels and the listing text." : p.phase.goal}</p>
      {!p.finished && p.next.length > 0 && (
        <ul>{p.next.map((s) => <li key={s.id}><b>{s.day === 0 ? "Launch day" : `Day ${s.day}`}</b> ({fmtDate(s.date)}): {s.title.replace(/^Day \d+: /, "")}</li>)}</ul>
      )}
      {p.overdue.length > 0 && !p.before && <p className="fine">Earlier steps you haven&apos;t ticked are marked below.</p>}
    </div>
  );
}
