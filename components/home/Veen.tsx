import { FOUNDER, photoUrl } from "@/lib/founder";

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
    <a className="veen-by" href="#veen"><VeenAvatar size={34} /><span>Built by <b>{FOUNDER.name}</b>, who manages Amazon ad accounts every day and automated the job</span></a>
  );
}

/** "Built by someone who does this job": the founder runs Amazon ad accounts daily and automated the repetitive part. */
export function VeenSection() {
  return (
    <section className="hband veen-band" id="veen">
      <div className="veen">
        <div className="veen-photo"><VeenAvatar size={220} ring /><span className="veen-tag">☕ Still does the job every day</span></div>
        <div className="veen-text">
          <span className="kicker">Who&apos;s behind Rocco</span>
          <h2 className="big-h">Built by someone who runs Amazon ads every day.<br /><span className="blue">Then automated the boring part.</span></h2>
          <blockquote className="veen-q">&ldquo;{FOUNDER.line}&rdquo;</blockquote>
          <p className="veen-sig">{FOUNDER.name} · <a href={FOUNDER.x} rel="me noopener" target="_blank">@veenonx</a></p>
          <ul className="veen-facts">
            <li><b>{FOUNDER.years} years</b><span>managing Amazon accounts</span></li>
            <li><b>Every day</b><span>still managing ad accounts</span></li>
            <li><b>Every change</b><span>logged, measured and undoable</span></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
