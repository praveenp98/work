"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PERSONAS, type Objection, type PersonaId } from "@/lib/home-personas";
import { HireButton } from "@/components/home/HireButton";
import { track } from "@/lib/analytics";

const IDS = PERSONAS.map((p) => p.id);

/**
 * "Who's reading?" One tab per buyer type; each answers that buyer's first objections in plain words, then shows the
 * plan that fits and who should pick something else. #brand / #agency / #reseller / #vendor open a tab directly.
 */
/** `more`: extra answers per tab, worked out on the server (e.g. Brand ads, which follow the video switch). */
export function ForYou({ google, more }: { google?: boolean; more?: Partial<Record<PersonaId, Objection[]>> }) {
  const [id, setId] = useState<PersonaId>("brand");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const read = () => { const h = window.location.hash.slice(1) as PersonaId; if (IDS.includes(h)) setId(h); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const pick = (next: PersonaId, focus = false) => {
    setId(next);
    track("home_persona", { persona: next });
    if (focus) tabs.current[IDS.indexOf(next)]?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    const i = IDS.indexOf(id);
    if (e.key === "ArrowRight") { e.preventDefault(); pick(IDS[(i + 1) % IDS.length], true); }
    if (e.key === "ArrowLeft") { e.preventDefault(); pick(IDS[(i - 1 + IDS.length) % IDS.length], true); }
  };

  const base = PERSONAS.find((x) => x.id === id)!;
  const p = { ...base, objections: [...base.objections, ...(more?.[id] ?? [])] };
  return (
    <div className="fy">
      <div className="fy-tabs" role="tablist" aria-label="Who are you?" onKeyDown={onKey}>
        {PERSONAS.map((x, i) => (
          <button key={x.id} ref={(el) => { tabs.current[i] = el; }} role="tab" id={`fy-tab-${x.id}`} aria-controls={`fy-panel-${x.id}`} aria-selected={x.id === id} tabIndex={x.id === id ? 0 : -1} className={x.id === id ? "on" : ""} onClick={() => pick(x.id)}>
            <span aria-hidden>{x.emoji}</span> {x.tab}
          </button>
        ))}
      </div>

      <div className="fy-panel" role="tabpanel" id={`fy-panel-${p.id}`} aria-labelledby={`fy-tab-${p.id}`} key={p.id}>
        <div className="fy-left">
          <p className="fy-hello">{p.hello}</p>
          <ul className="fy-pain">{p.pain.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="fy-plan">
            <span className="fy-plan-k">Your plan</span>
            <b>{p.plan.name}</b>
            <span className="fy-plan-p">{p.plan.price}</span>
            <span className="fy-plan-n">{p.plan.note}</span>
            <div className="fy-plan-cta">
              <HireButton google={google} {...p.plan.intent} label="Connect your Amazon · free →" className="btn hire-cta" />
              <Link className="fy-more" href={p.plan.href}>See {p.plan.name} →</Link>
            </div>
          </div>
          <p className="fy-notfor"><b>Honestly, not for you if:</b> {p.notFor}</p>
        </div>
        <div className="fy-right">
          <p className="fy-think">What you&apos;re probably thinking</p>
          <ul className="fy-obj">
            {p.objections.map((o, i) => (
              <li key={o.q} style={{ ["--d" as string]: `${i * 80}ms` }}>
                <q>{o.q}</q>
                <p>{o.a}</p>
                {o.link && <Link href={o.link.href}>{o.link.label} →</Link>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
