import Link from "next/link";
import { CASE, FOUNDER, caseLive, photoUrl } from "@/lib/founder";

/** Veen's round photo, or a round "V" until public/veen.jpg exists. Server component (checks the file at build). */
export function VeenAvatar({ size = 40, ring = false }: { size?: number; ring?: boolean }) {
  const src = photoUrl();
  return (
    <span className={`veen-av${ring ? " ring" : ""}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden={!src}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={`${FOUNDER.name}, who built Rocco`} width={size} height={size} /> : "V"}
    </span>
  );
}

/** Hero byline: a face behind the product. */
export function VeenByline() {
  return (
    <a className="veen-by" href="#veen"><VeenAvatar size={34} /><span>Built by <b>{FOUNDER.name}</b>, an Amazon manager for {FOUNDER.years} years who uses Rocco every morning</span></a>
  );
}

/** "Built by someone who does this job": founder + (when real numbers exist) the case study from Veen's own account. */
export function VeenSection() {
  const live = caseLive();
  return (
    <section className="hband veen-band" id="veen">
      <div className="veen">
        <div className="veen-photo"><VeenAvatar size={220} ring /><span className="veen-tag">☕ Every morning, on a real account</span></div>
        <div className="veen-text">
          <span className="kicker">Who&apos;s behind Rocco</span>
          <h2 className="big-h">Built by an Amazon manager.<br /><span className="blue">Used by one every morning.</span></h2>
          <blockquote className="veen-q">&ldquo;{FOUNDER.line}&rdquo;</blockquote>
          <p className="veen-sig">{FOUNDER.name} · <a href={FOUNDER.x} rel="me noopener" target="_blank">@veenonx</a></p>
          <ul className="veen-facts">
            <li><b>{FOUNDER.years} years</b><span>running Amazon accounts</span></li>
            <li><b>Every day</b><span>Rocco runs on the account I manage</span></li>
            <li><b>Every change</b><span>logged, measured and undoable, mine included</span></li>
          </ul>
          {!live && <p className="fine veen-soon">Measured results from my own account go here once each change has had its week to prove itself. No made-up numbers, ever.</p>}
        </div>
      </div>
      {live && (
        <div className="case">
          <p className="case-k">Case study · {CASE.account} · {CASE.period}</p>
          <h3 className="case-h">{CASE.headline}</h3>
          <ul className="case-stats">{CASE.stats.map((s) => <li key={s.label}><b>{s.value}</b><span>{s.label}</span><em>{s.detail}</em></li>)}</ul>
          <div className="case-shots">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {CASE.screenshots.map((s) => <figure key={s.src}><img src={s.src} alt={s.alt} loading="lazy" /><figcaption>{s.alt}</figcaption></figure>)}
          </div>
          {CASE.quote && <p className="case-quote">&ldquo;{CASE.quote}&rdquo;</p>}
          <p className="fine">Straight from Rocco&apos;s change log on the account. <Link href="/answers/rocco-results">What results to expect on yours →</Link></p>
        </div>
      )}
    </section>
  );
}
