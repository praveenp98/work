"use client";
import { useEffect, useRef, useState } from "react";
import { Waiting } from "@/components/Waiting";
import type { SbAd, SbConcept, SbKeyword } from "@/lib/sb-ads";

type Item = { sku: string; asin: string; title: string; units: number };
type Plan = {
  product: { sku: string; asin: string; title: string; price?: number }; brand: { id: string; name?: string };
  photos: string[]; concepts: SbConcept[]; keywords: SbKeyword[]; bid: { ceiling: number; cvr: number; acos: number; clicks: number; orders: number };
  budget: number; others: { sku: string; asin: string; title: string }[];
  video: { possible: boolean; used: number; included: number; extraLeft: number; extraPrice: number; buyUrl: string | null; seconds: number; cost: number }; ads: SbAd[]; warn?: string;
};

const PLAN_STEPS = [
  { at: 0, text: "Reading this product's live listing and photos from Amazon" },
  { at: 6, text: "Checking your brand on the ads account (Sponsored Brands needs Brand Registry)" },
  { at: 14, text: "Asking Amazon which searches fit this product, with suggested bids" },
  { at: 30, text: "Matching the searches that already sold it in your ads" },
  { at: 40, text: "Working the bid ceiling back from your price and conversion rate" },
];
const VIDEO_STEPS = [
  { at: 0, text: "Placing your real product into a 16:9 scene for the first frame" },
  { at: 25, text: "Checking the first frame and saving it" },
  { at: 45, text: "Sending the frame to Higgsfield to start the 15-second video" },
];
const RENDER_STEPS = [
  { at: 0, text: "Higgsfield is queuing the video" },
  { at: 30, text: "Rendering motion from your first frame (1080p)" },
  { at: 150, text: "Still rendering: 15 seconds of 1080p video usually takes 2–6 minutes" },
  { at: 330, text: "Finishing and encoding the MP4" },
];
const LAUNCH_STEPS = [
  { at: 0, text: "Checking your brand on the ads account" },
  { at: 8, text: "Sending the video file to DataDoe" },
  { at: 30, text: "Handing it to Amazon's ad library (Amazon then checks it, up to 6 hours)" },
];
const BUILD_STEPS = [
  { at: 0, text: "Checking every step with Amazon first (free dry run)" },
  { at: 10, text: "Creating the Sponsored Brands campaign with your daily budget" },
  { at: 30, text: "Adding the ad group at the bid ceiling" },
  { at: 50, text: "Adding the ad" },
  { at: 75, text: "Adding the keywords at their bids" },
];

const api = (body: object) => fetch("/api/w/brand-ads", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ ok: false, error: "No connection. Try again." }));
const STAGE: Record<string, string> = { frame: "Making the first frame", video: "Rendering the video", ready: "Ready to watch · not in Amazon yet", uploading: "Sending to Amazon", checking: "Amazon is checking the video (up to 6 hours)", building: "Building the campaign", live: "Live in Amazon", paused: "Paused", failed: "Didn't finish" };

export function BrandAdsStudio({ token, account, sym, items, first, ads: initial, audit }: { token: string; account: string; sym: string; items: Item[]; first?: string; ads: SbAd[]; audit?: string }) {
  const [sku, setSku] = useState(first && items.some((i) => i.sku === first) ? first : items[0]?.sku ?? "");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [ads, setAds] = useState<SbAd[]>(initial);
  const [format, setFormat] = useState<"video" | "collection">("video");
  const [idea, setIdea] = useState<SbConcept | null>(null);
  const [photo, setPhoto] = useState("");
  const [kws, setKws] = useState<SbKeyword[]>([]); const [off, setOff] = useState<Set<string>>(new Set());
  const [budget, setBudget] = useState("20");
  const [picked, setPicked] = useState<Set<string>>(new Set()); const [headline, setHeadline] = useState("");
  const base = { t: token, account };

  const upsert = (a: SbAd) => setAds((l) => [a, ...l.filter((x) => x.id !== a.id)]);
  const load = async () => {
    setBusy("plan"); setErr(""); setNote(""); setPlan(null);
    const d = await api({ ...base, op: "plan", sku });
    setBusy("");
    if (d.audit && audit) { window.location.href = audit; return; }
    if (!d.ok) { setErr(d.error ?? "Couldn't plan it."); return; }
    setPlan(d); setIdea(d.concepts[0] ?? null); setPhoto(d.photos[0] ?? ""); setKws(d.keywords); setOff(new Set()); setBudget(String(d.budget));
    setPicked(new Set(d.others.slice(0, 2).map((o: { asin: string }) => o.asin))); setFormat(d.video.possible ? "video" : "collection");
  };

  // Poll unfinished ads: rendering every 10 s, Amazon's check every 60 s (it can take hours).
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const open = ads.filter((a) => a.stage === "video" || a.stage === "checking");
    if (!open.length) return;
    const wait = open.some((a) => a.stage === "video") ? 10_000 : 60_000;
    timer.current = setTimeout(async () => {
      for (const a of open) { const d = await api({ ...base, op: "status", id: a.id }); if (d.ad) upsert(d.ad); }
    }, wait);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ads]);

  const chosen = kws.filter((k) => !off.has(k.keyword));
  const b = Math.max(10, Math.min(200, Math.round(Number(budget) || 0)));

  const makeVideo = async () => {
    if (!idea || !photo) return;
    setBusy("video"); setErr(""); setNote("");
    const d = await api({ ...base, op: "video", sku, concept: idea, photo });
    setBusy("");
    if (d.ad) upsert(d.ad);
    if (!d.ok) setErr(d.error ?? "The video didn't start.");
    else setNote("The video is rendering. It shows up below when it's done; nothing goes to Amazon until you say yes.");
  };
  const launchVideo = async (a: SbAd) => {
    if (!confirm(`Send this video to Amazon and build a Sponsored Brands campaign at ${sym}${b}/day with ${chosen.length} keywords? Amazon checks the video first (up to 6 hours); the campaign is built when it passes.`)) return;
    setBusy(`launch:${a.id}`); setErr("");
    const d = await api({ ...base, op: "launch", id: a.id, keywords: chosen, budget: b });
    setBusy("");
    if (d.ad) upsert(d.ad);
    if (!d.ok) setErr(d.error ?? "It didn't go through.");
  };
  const launchCollection = async () => {
    if (!plan) return;
    const asins = [plan.product.asin, ...picked];
    if (!confirm(`Build a Sponsored Brands product ad with ${asins.length} products at ${sym}${b}/day and ${chosen.length} keywords in Amazon now?`)) return;
    setBusy("collection"); setErr("");
    const d = await api({ ...base, op: "collection", sku, asins, headline, keywords: chosen, budget: b });
    setBusy("");
    if (d.ad) upsert(d.ad);
    if (!d.ok) setErr(d.error ?? "It didn't go through."); else setNote("Live in Amazon ✓ Rocco judges it in 14 days.");
  };
  const pause = async (a: SbAd) => {
    if (!confirm("Pause this brand ad campaign in Amazon?")) return;
    setBusy(`pause:${a.id}`);
    const d = await api({ ...base, op: "pause", id: a.id });
    setBusy("");
    if (d.ad) upsert(d.ad);
    if (!d.ok) setErr(d.error ?? "Couldn't pause it.");
  };

  const headlineLeft = 32 - headline.trim().length;
  return (
    <div className="sb">
      <div className="sb-pick">
        <label>Product <select value={sku} onChange={(e) => { setSku(e.target.value); setPlan(null); }}>{items.map((i) => <option key={i.sku} value={i.sku}>{i.title.slice(0, 70)}</option>)}</select></label>
        <button className="btn" disabled={!!busy || !sku} onClick={load}>{busy === "plan" ? "Planning…" : plan ? "Plan again" : "Plan a brand ad"}</button>
      </div>
      <Waiting active={busy === "plan"} title="Planning your brand ad" total={50} steps={PLAN_STEPS} />
      {err && <p className="sb-err" role="alert">{err}</p>}
      {note && <p className="fine" role="status">{note}</p>}

      {plan && (
        <div className="sb-plan">
          {plan.warn && <p className="fine">{plan.warn}</p>}
          <div className="sb-tabs" role="tablist">
            <button role="tab" aria-selected={format === "video"} className={format === "video" ? "on" : ""} onClick={() => setFormat("video")}>Video ad</button>
            <button role="tab" aria-selected={format === "collection"} className={format === "collection" ? "on" : ""} onClick={() => setFormat("collection")}>Product image ad</button>
          </div>

          {format === "video" ? (
            !plan.video.possible ? <p className="fine">Video making isn&apos;t switched on yet. The product image ad works now.</p> : (
              <section className="sb-sec">
                <h3>1. Pick the photo and the idea</h3>
                <p className="fine">The video starts on a frame made from your real product photo, plays 15 seconds in 1080p, and has no words on screen (brand videos play muted, and on-screen text is where claims get rejected). {plan.video.used}/{plan.video.included} videos used this month{plan.video.extraLeft ? `, plus ${plan.video.extraLeft} extra paid for` : ""}.</p>
                {plan.photos.length ? <div className="sb-photos">{plan.photos.map((u) => <button key={u} className={u === photo ? "on" : ""} onClick={() => setPhoto(u)} aria-label="Use this photo"><img src={u} alt="" /></button>)}</div> : <p className="sb-err">Amazon didn&apos;t return photos for this listing. Try again in a minute.</p>}
                <div className="sb-ideas">{plan.concepts.map((c) => <button key={c.id} className={idea?.id === c.id ? "on" : ""} onClick={() => setIdea(c)}><b>{c.name}</b><span>{c.why}</span></button>)}</div>
                {idea && (
                  <details className="sb-edit"><summary>Change the scene or the motion</summary>
                    <label>First frame<textarea rows={3} value={idea.frame} onChange={(e) => setIdea({ ...idea, id: "custom", frame: e.target.value })} /></label>
                    <label>Motion<textarea rows={3} value={idea.motion} onChange={(e) => setIdea({ ...idea, id: "custom", motion: e.target.value })} /></label>
                  </details>
                )}
                {plan.video.used >= plan.video.included && !plan.video.extraLeft ? (
                  <p className="fine">This month&apos;s {plan.video.included} videos are made. {plan.video.buyUrl ? <><a className="btn" href={plan.video.buyUrl}>Buy one more video · ${plan.video.extraPrice}</a> It&apos;s added here as soon as the payment goes through, works on any of your accounts and doesn&apos;t expire.</> : "More next month."}</p>
                ) : (
                  <button className="btn" disabled={!!busy || !idea || !photo} onClick={makeVideo}>{busy === "video" ? "Starting the video…" : plan.video.used >= plan.video.included ? "Make the video (uses 1 extra)" : "Make the video"}</button>
                )}
                <Waiting active={busy === "video"} title="Starting your video" total={60} steps={VIDEO_STEPS} />
              </section>
            )
          ) : (
            <section className="sb-sec">
              <h3>1. Pick the products</h3>
              <p className="fine">Amazon shows 3 to 10 of your products with their main images under your brand and headline. Shoppers who click see a page with just these products.</p>
              <ul className="sb-others">
                <li><label><input type="checkbox" checked disabled /> {plan.product.title.slice(0, 80)} <span className="fine">(this product)</span></label></li>
                {plan.others.map((o) => <li key={o.asin}><label><input type="checkbox" checked={picked.has(o.asin)} onChange={(e) => { const n = new Set(picked); if (e.target.checked && n.size < 9) n.add(o.asin); else n.delete(o.asin); setPicked(n); }} /> {o.title.slice(0, 80)}</label></li>)}
              </ul>
              {plan.others.length < 2 && <p className="sb-err">A product image ad needs at least 3 products that sell. Use the video ad for a single product.</p>}
              <label className="sb-head">Headline <span className="fine">(optional; Amazon writes one if empty)</span><input maxLength={32} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder={`${plan.brand.name ?? "Your brand"}: made for every day`} /><span className={headlineLeft < 0 ? "sb-err" : "fine"}>{headlineLeft} characters left. No #1, best seller, sale or all caps.</span></label>
            </section>
          )}

          <section className="sb-sec">
            <h3>2. Keywords and bids</h3>
            <p className="fine">Bid ceiling <b>{sym}{plan.bid.ceiling.toFixed(2)} a click</b> = price {plan.product.price ? `${sym}${plan.product.price.toFixed(2)}` : "(unknown)"} × {Math.round(plan.bid.cvr * 100)}% conversion {plan.bid.clicks >= 30 ? `(yours: ${plan.bid.orders} orders from ${plan.bid.clicks} clicks)` : "(brand ads, no history yet)"} × {Math.round(plan.bid.acos * 100)}% target ACoS. No keyword bids above it.</p>
            {kws.length ? (
              <ul className="sb-kws">{kws.map((k) => <li key={k.keyword}><label><input type="checkbox" checked={!off.has(k.keyword)} onChange={(e) => { const n = new Set(off); if (e.target.checked) n.delete(k.keyword); else n.add(k.keyword); setOff(n); }} /> <b>{k.keyword}</b> <span className="fine">{k.match.toLowerCase()} · {sym}{k.bid.toFixed(2)} · {k.why}</span></label></li>)}</ul>
            ) : <p className="fine">No keywords yet. Amazon will still show the ad on your brand searches once you add some later.</p>}
            <label className="sb-budget">Daily budget {sym}<input inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} /></label>
          </section>

          {format === "collection" && (
            <section className="sb-sec">
              <h3>3. Put it live</h3>
              <button className="btn" disabled={!!busy || plan.others.length < 2 || headlineLeft < 0} onClick={launchCollection}>{busy === "collection" ? "Building in Amazon…" : `Build the product ad · ${sym}${b}/day`}</button>
              <Waiting active={busy === "collection"} title="Building your brand ad in Amazon" total={110} steps={BUILD_STEPS} />
            </section>
          )}
        </div>
      )}

      {ads.length > 0 && (
        <section className="sb-sec">
          <h3>Your brand ads</h3>
          <ul className="sb-ads">{ads.map((a) => (
            <li key={a.id} className={`sb-ad is-${a.stage}`}>
              <div className="sb-ad-top"><b>{a.format === "video" ? "Video" : "Product image ad"} · {a.title.slice(0, 60)}</b><span className="sb-stage">{STAGE[a.stage]}</span></div>
              {a.videoUrl ? <video src={a.videoUrl} controls muted playsInline preload="metadata" poster={a.frameUrl} /> : a.frameUrl ? <img src={a.frameUrl} alt="First frame" /> : null}
              {a.stage === "video" && <Waiting active title="Rendering your video" total={360} steps={RENDER_STEPS} lateText="Taking longer than usual. Keep this page open or come back later: it keeps checking and shows the video here when it's done." />}
              {a.stage === "checking" && <p className="fine">Amazon reviews every brand video before it can run. Rocco checks every minute while this page is open and builds the campaign as soon as it passes.</p>}
              {a.stage === "ready" && a.format === "video" && (
                <div className="sb-yes">
                  <p className="fine">Watch it. If it looks right, Rocco sends it to Amazon and builds the campaign with the keywords and budget above{plan && plan.product.sku === a.sku ? "" : " (plan this product first to pick them)"}.</p>
                  <button className="btn" disabled={!!busy || !plan || plan.product.sku !== a.sku} onClick={() => launchVideo(a)}>{busy === `launch:${a.id}` ? "Sending to Amazon…" : `Use this video · ${sym}${b}/day`}</button>
                  <a className="linkbtn" href={a.videoUrl} download>Download</a>
                  <Waiting active={busy === `launch:${a.id}`} title="Sending your video to Amazon" total={60} steps={LAUNCH_STEPS} />
                </div>
              )}
              {a.done.length > 0 && <p className="fine">Done: {a.done.join(", ")}.</p>}
              {a.error && <p className="sb-err">{a.error}</p>}
              {a.stage === "live" && a.campaignId && <button className="btn small ghost" disabled={!!busy} onClick={() => pause(a)}>{busy === `pause:${a.id}` ? "Pausing…" : "Pause (undo)"}</button>}
              {busy === `pause:${a.id}` && <Waiting active title="Pausing in Amazon" total={20} steps={[{ at: 0, text: "Asking Amazon to pause the campaign" }, { at: 8, text: "Waiting for Amazon to confirm" }]} />}
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
