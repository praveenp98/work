import type { BrandSplit } from "@/lib/rules/brand-split";
import { scheduleLabel, type DaypartView } from "@/lib/rules/daypart";
import { hourText, WEEKDAY_SHORT, type Slot } from "@/lib/rules/hourly";

/**
 * Ad depth cards (Dec 5), ad plans only. Both read numbers Rocco already has; nothing here is estimated.
 *  - BrandSplitCard: the latest search term report split by the brand's own words (lib/rules/brand-split.ts).
 *  - ScheduleCard: ACoS by weekday (daily totals) or by hour (Amazon's hourly data), the same view the schedule job
 *    uses (lib/rules/daypart.ts). The title says which, so it never claims hours it can't see.
 */
const pct = (x: number | null) => (x === null || !Number.isFinite(x) ? "–" : `${Math.round(x * 100)}%`);

export function BrandSplitCard({ split, target, fmt }: { split: BrandSplit; target: number; fmt: (n: number) => string }) {
  const { branded: b, nonBranded: n } = split;
  if (b.spend + n.spend <= 0) return null;
  const share = split.nonBrandedShare;
  const tone = (a: number | null) => (a === null ? "" : a <= target ? "good" : "bad");
  return (
    <section className="ad-depth" aria-label="Branded vs non-branded ads">
      <header><span className="ad-k">Branded vs non-branded</span><small>last search term report</small></header>
      <div className="bs-grid">
        <div className={`bs-lane ${tone(split.brandedAcos)}`}>
          <span>Your brand&apos;s searches</span>
          <b>{pct(split.brandedAcos)} <small>ACoS</small></b>
          <small>{fmt(b.spend)} spend · {fmt(b.sales)} sales · {b.terms} search{b.terms === 1 ? "" : "es"}</small>
        </div>
        <div className={`bs-lane ${tone(split.nonBrandedAcos)}`}>
          <span>Everything else (new shoppers)</span>
          <b>{pct(split.nonBrandedAcos)} <small>ACoS</small></b>
          <small>{fmt(n.spend)} spend · {fmt(n.sales)} sales · {n.terms} search{n.terms === 1 ? "" : "es"}</small>
        </div>
        <div className="bs-share">
          <span>Non-branded share of ad sales</span>
          <b>{pct(share)}</b>
          <div className="bs-bar" aria-hidden><i style={{ width: `${Math.round((share ?? 0) * 100)}%` }} /></div>
        </div>
      </div>
      <p className="ad-note">
        {split.phrases.length ? <>Branded = a search with {split.phrases.slice(0, 4).map((p) => `“${p}”`).join(", ")}{split.phrases.length > 4 ? "…" : ""} in it. </> : <>No brand words set, so everything counts as non-branded. Add them in your strategy. </>}
        Branded searches are people who already know you: a low ACoS there flatters the total. The non-branded number is what your ads cost to win new customers (target {Math.round(target * 100)}%).
      </p>
    </section>
  );
}

export function ScheduleCard({ view, target }: { view: DaypartView; target: number }) {
  const hourly = view.source === "hourly" && !!view.byHour;
  const slots: { label: string; s: Slot; best: boolean }[] = hourly
    ? view.byHour!.map((s, h) => ({ label: h % 3 === 0 ? hourText(h).replace(" ", "") : "", s, best: !!view.window && h >= view.window.start && h < view.window.end }))
    : [1, 2, 3, 4, 5, 6, 7].map((d) => ({ label: WEEKDAY_SHORT[d], s: view.byWeekday[d], best: view.bestDays.includes(d) }));
  const acos = (s: Slot) => (s.sales > 0 ? s.spend / s.sales : null);
  const max = Math.max(target * 1.5, ...slots.map((x) => acos(x.s) ?? 0).filter((a) => a < 3));
  if (!slots.some((x) => x.s.spend > 0)) return null;
  return (
    <section className="ad-depth" aria-label={`${scheduleLabel(view.source)}: ACoS by ${hourly ? "hour" : "day"}`}>
      <header><span className="ad-k">{scheduleLabel(view.source)}</span><small>ACoS by {hourly ? "hour of day" : "day of week"} · last {view.days} days</small></header>
      <div className={`sch-bars${hourly ? " hourly" : ""}`} role="img" aria-label={slots.map((x) => `${x.label || ""} ${pct(acos(x.s))}`).join(", ")}>
        <span className="sch-target" style={{ bottom: `calc(18px + (100% - 36px) * ${Math.min(0.88, (target / max) * 0.88)})` }}><em>target {Math.round(target * 100)}%</em></span>
        {slots.map((x, i) => {
          const a = acos(x.s);
          return (
            <div key={i} className={`sch-col${x.best ? " best" : ""}${a === null ? " none" : ""}`}>
              {!hourly && <small className="sch-v">{pct(a)}</small>}
              <i style={{ height: `${a === null ? 2 : Math.max(3, Math.min(88, (a / max) * 88))}%` }} />
              <span>{x.label}</span>
            </div>
          );
        })}
      </div>
      <p className="ad-note">
        {view.bestDays.length ? <>Best: {view.bestDays.map((d) => WEEKDAY_SHORT[d]).join(", ")}{view.window ? `, ${hourText(view.window.start)}–${hourText(view.window.end)}` : ""} (highlighted). </> : <>No day stands out clearly, so no schedule job. </>}
        {hourly
          ? "From Amazon's hourly data (Marketing Stream), in your ads account's time zone."
          : "From daily totals. I can't see hours until Amazon's hourly data (Marketing Stream) is switched on for your account."}
      </p>
      {view.pacer && (
        <p className="ad-note">
          <b>Budget pacer:</b>{" "}
          {view.pacer.jobs
            ? `${view.pacer.jobs} winning campaign${view.pacer.jobs === 1 ? "" : "s"} ran out of budget early: see "Keep winners running all day" in today's jobs.`
            : view.pacer.capped
              ? `${view.pacer.capped} of ${view.pacer.campaigns} campaigns ran out of budget on 3+ days, but none is under your ${Math.round(target * 100)}% target with enough orders, so I don't raise them.`
              : `none of your ${view.pacer.campaigns} campaigns ran out of budget often enough to matter. I check every day.`}
        </p>
      )}
    </section>
  );
}
