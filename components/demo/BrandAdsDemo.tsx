"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Brand ads demo (/demo/brand-ads): the Sponsored Brands video flow inside Rocco, auto-playing, for a recorded film.
 * Made-up brand (Oakline Kitchen, the same as the demo workspace in lib/demo-seed.ts: bamboo cutting board, $29.99)
 * with drawn product images (public/demo/brand-ads/*.svg). Keywords and bids are example numbers, worked out with the
 * same formula as lib/sb-ads.ts sbCeiling ($29.99 × 6% × 30% = $0.54). Videos: drop renders at
 * public/demo/brand-ads/ad-1.mp4 … ad-3.mp4 and they play; until then the first frame is shown moving.
 * Not indexed, not linked from the site.
 */
const PRICE = 29.99;
const CEIL = Math.round(PRICE * 0.06 * 0.3 * 100) / 100;
const IDEAS = [
  { id: 1, name: "Big enough for the whole dinner", why: "Evening kitchen: tomatoes sliced, the board stays put, juice stays in the groove.", img: "/demo/brand-ads/board-hero.svg" },
  { id: 2, name: "From board to table", why: "Weekend lunch: lemons, cucumber and carrots, then the board goes straight to the table.", img: "/demo/brand-ads/board-kitchen.svg" },
  { id: 3, name: "Three sizes, one set", why: "Top-down on a light counter: the three boards stack. Product only.", img: "/demo/brand-ads/board-set.svg" },
];
const KW = [
  { k: "bamboo cutting board", m: "Exact", b: CEIL, why: "already sells this board" },
  { k: "large cutting board", m: "Exact", b: 0.5, why: "already sells this board" },
  { k: "cutting board with juice groove", m: "Broad", b: 0.46, why: "Amazon suggests it" },
  { k: "wood cutting board", m: "Broad", b: 0.42, why: "Amazon suggests it" },
  { k: "chopping board set", m: "Broad", b: 0.38, why: "Amazon suggests it" },
];
const LIVE = ["Video sent to Amazon", "Amazon's video check passed", "Campaign made · $20/day", "Ad group + video ad made", "5 keywords added, none above $" + CEIL.toFixed(2)];

type Stage = "intro" | "pick" | "plan" | "ideas" | "render" | "video" | "keywords" | "push" | "live" | "price";
const TOUR: { s: Stage; cap: string; ms: number }[] = [
  { s: "intro", cap: "Sponsored Brands video ads, made inside Rocco.", ms: 4000 },
  { s: "pick", cap: "Brand ads → pick the product. Here: Oakline Kitchen's bamboo board.", ms: 4500 },
  { s: "plan", cap: "Rocco reads the listing, checks Brand Registry and finds the searches that already sell it.", ms: 5000 },
  { s: "ideas", cap: "Three video ideas, each starting from the real product photo. Pick one.", ms: 6500 },
  { s: "render", cap: "Rocco makes the first frame from your photo, then a 15-second video.", ms: 5000 },
  { s: "video", cap: "Watch it before anything goes to Amazon. No words added on screen: brand videos play muted.", ms: 8000 },
  { s: "keywords", cap: `Bids are worked back from the price: $${PRICE.toFixed(2)} × 6% conversion × 30% ACoS = $${CEIL.toFixed(2)} a click, tops.`, ms: 7500 },
  { s: "push", cap: "Happy with it? Push it live.", ms: 3500 },
  { s: "live", cap: "Rocco sends it to Amazon, waits for the video check and builds the campaign. Pause undoes it.", ms: 7000 },
  { s: "price", cap: "2 brand videos a month are in Hire Rocco. Every extra video ad: $10.", ms: 6000 },
];
const ORDER = TOUR.map((t) => t.s);

export function BrandAdsDemo() {
  const [i, setI] = useState(0);
  // ?at=N starts at step N (for screenshots and re-recording one part).
  useEffect(() => { const n = Number(new URLSearchParams(location.search).get("at")); if (n > 0 && n < TOUR.length) setI(n); }, []);
  const [tick, setTick] = useState(0);
  const [hasVideo, setHasVideo] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  // Bring the newest panel into view as the tour moves on (the film is one fixed-size window).
  useEffect(() => { const secs = root.current?.querySelectorAll(".bd-sec"); secs?.[secs.length - 1]?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [i]);
  const s = TOUR[i].s;
  const at = (x: Stage) => ORDER.indexOf(s) >= ORDER.indexOf(x);

  useEffect(() => {
    const t = setTimeout(() => { setI((n) => (n + 1 < TOUR.length ? n + 1 : n)); setTick(0); }, TOUR[i].ms);
    const w = window as unknown as { __roccoFilm?: { done: boolean } };
    w.__roccoFilm = { done: i === TOUR.length - 1 };
    return () => clearTimeout(t);
  }, [i]);
  useEffect(() => { const id = setInterval(() => setTick((n) => n + 1), 700); return () => clearInterval(id); }, [i]);

  if (s === "intro" || s === "price") {
    return (
      <div className="bd-card">
        <span className="bd-logo">🦝 Rocco</span>
        {s === "intro" ? <h1>Brand ads, made for you.</h1> : <h1>2 videos a month in Hire Rocco.<br />Every extra video ad: <b>$10</b>.</h1>}
        <p>{s === "price" ? "Made inside Rocco, live in Amazon only after your yes. Pause undoes it." : TOUR[i].cap}</p>
        {s === "price" && <button className="bd-replay" onClick={() => setI(0)}>Watch again</button>}
      </div>
    );
  }

  const idea = IDEAS[0];
  return (
    <div className="bd" ref={root}>
      <aside className="bd-nav" aria-hidden>
        <b>🦝 Rocco</b>
        {["Today", "Products", "Images", "Brand ads", "Change log"].map((n) => <span key={n} className={n === "Brand ads" ? "on" : ""}>{n === "Brand ads" ? "🎬 " : ""}{n}</span>)}
      </aside>
      <main className="bd-main">
        <header className="bd-head"><h2>Brand ads</h2><span className="bd-acct">Oakline Kitchen · US</span></header>

        <div className="bd-sec">
          <div className="bd-row">
            <div className="bd-select">Bamboo Cutting Board, Large · ${PRICE.toFixed(2)}</div>
            <button className={`bd-btn ${s === "pick" ? "pulse" : ""}`}>{s === "pick" ? "Plan a brand ad" : "Plan again"}</button>
          </div>
          {s === "plan" && <Steps title="Planning your brand ad" n={tick} items={["Reading the listing and photos", "Checking Brand Registry: Oakline Kitchen ✓", "Finding the searches that already sell it", "Writing three video ideas"]} />}
        </div>

        {at("ideas") && (
          <div className="bd-sec">
            <h3>1. Pick the photo and the idea</h3>
            <div className="bd-photos">{["board-hero.svg", "board-kitchen.svg", "board-set.svg"].map((p, n) => <img key={p} src={`/demo/brand-ads/${p}`} alt="" className={n === 0 ? "on" : ""} />)}</div>
            <div className="bd-ideas">{IDEAS.map((d) => <div key={d.id} className={`bd-idea ${d.id === 1 && tick > 2 || at("render") && d.id === 1 ? "on" : ""}`}><b>{d.name}</b><span>{d.why}</span></div>)}</div>
            {s === "ideas" && <button className={`bd-btn ${tick > 4 ? "pulse" : ""}`}>Make the video</button>}
            {s === "render" && <Steps title="Making your video" n={tick} items={["First frame from your real photo (16:9)", "Rendering 15 seconds at 1080p", "Checking the product looks like the photo", "Ready to watch"]} />}
          </div>
        )}

        {at("video") && (
          <div className="bd-sec bd-vid">
            <h3>2. Watch it</h3>
            {hasVideo
              ? <video src={`/demo/brand-ads/ad-${idea.id}.mp4`} autoPlay muted loop playsInline onError={() => setHasVideo(false)} />
              : <div className="bd-frame"><img src={idea.img} alt="Bamboo Cutting Board, Large" /><span>{idea.name}</span></div>}
            <p className="bd-fine">Ready to watch · not in Amazon yet</p>
          </div>
        )}

        {at("keywords") && (
          <div className="bd-sec">
            <h3>3. Keywords and bids <small>(example numbers)</small></h3>
            <p className="bd-fine">Never above <b>${CEIL.toFixed(2)}</b> a click until this board has 30 clicks of its own data.</p>
            <table className="bd-kw"><tbody>{KW.map((k) => <tr key={k.k}><td>{k.k}</td><td>{k.m}</td><td>${k.b.toFixed(2)}</td><td className="bd-fine">{k.why}</td></tr>)}</tbody></table>
            {!at("live") && <button className={`bd-btn big ${s === "push" ? "pulse" : ""}`}>Push it live · $20/day</button>}
          </div>
        )}

        {s === "live" && (
          <div className="bd-sec bd-live">
            <ol>{LIVE.map((l, n) => <li key={l} className={tick > n ? "done" : tick === n ? "now" : ""}>{l}</li>)}</ol>
            {tick > LIVE.length && <p className="bd-ok">Live in Amazon ✓ <span>Pause = undo · measured after 14 days</span></p>}
          </div>
        )}
      </main>
      <p className="bd-cap" role="status">{TOUR[i].cap}</p>
    </div>
  );
}

function Steps({ title, n, items }: { title: string; n: number; items: string[] }) {
  return (
    <div className="wt"><div className="wt-top"><b>{title}</b></div>
      <div className="wt-bar"><i style={{ width: `${Math.min(96, (n / items.length) * 100)}%` }} /></div>
      <ol className="wt-steps">{items.map((t, k) => <li key={t} className={k < n ? "done" : k === n ? "now" : ""}>{t}</li>)}</ol>
    </div>
  );
}
