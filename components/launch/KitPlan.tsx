import { fmtDate } from "@/lib/season";
import type { CheckStatus, KitArea, KitStep, ShipCheck } from "@/lib/launch-kit";

const AREA: Record<KitArea, string> = { listing: "Listing", ads: "Ads", promo: "Coupon", reviews: "Reviews", season: "Season", check: "Check", stock: "Stock" };
const STATUS: Record<CheckStatus, string> = { block: "Fix first", warn: "Check", todo: "To do", done: "Done" };
const dayLabel = (d: number) => (d === 0 ? "Launch day" : d % 7 === 0 ? `Week ${d / 7}` : `Day ${d}`);

/** "Your first 90 days": the dated plan, grouped by day (server component; also used on the public /launch preview). */
export function NinetyDays({ steps }: { steps: KitStep[] }) {
  const days = [...new Set(steps.map((s) => s.day))];
  return (
    <ol className="lk-days">
      {days.map((d) => {
        const list = steps.filter((s) => s.day === d);
        return (
          <li key={d} className="lk-day">
            <div className="lk-when"><b>{dayLabel(d)}</b><span>{fmtDate(list[0].date)}</span></div>
            <ul>
              {list.map((s, i) => (
                <li key={i} className={`lk-step lk-${s.area}`}>
                  <span className="lk-tag">{AREA[s.area]}</span>
                  <div>
                    <b>{s.title}</b>
                    <p>{s.detail}</p>
                    <small>{s.rocco ? "Rocco does this after your yes, once Amazon is connected." : "You do this in Seller Central; Rocco reminds you."}</small>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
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
