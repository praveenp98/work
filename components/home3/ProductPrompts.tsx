"use client";
import { useState } from "react";
import { PRODUCTS, WHERE_LABEL, type Product } from "@/lib/home-mcp";
import { CopyPrompt } from "./CopyPrompt";

const GROUPS = ["All", "Ads", "Listings", "Account"] as const;

/** Every product as a prompt card: what to paste, what Rocco does, the time it takes by hand. */
export function ProductPrompts() {
  const [g, setG] = useState<(typeof GROUPS)[number]>("All");
  const list = PRODUCTS.filter((p) => g === "All" || p.group === g);
  const max = Math.max(...PRODUCTS.map((p) => p.handMins));
  return (
    <>
      <div className="m3-tabs" role="tablist" aria-label="Filter">
        {GROUPS.map((x) => <button key={x} role="tab" aria-selected={g === x} className={g === x ? "on" : ""} onClick={() => setG(x)}>{x}</button>)}
      </div>
      <ul className="m3-cards">{list.map((p) => <Card key={p.id} p={p} max={max} />)}</ul>
    </>
  );
}

function Card({ p, max }: { p: Product; max: number }) {
  return (
    <li className={`m3-card w-${p.where}`} id={`p-${p.id}`}>
      <div className="m3-card-top"><span className="m3-ic" aria-hidden>{p.ic}</span><h3>{p.name}</h3></div>
      <p className="m3-does">{p.does}</p>
      <div className="m3-time" aria-label={`By hand about ${p.byHand}`}>
        <div><span>By hand</span><i style={{ width: `${Math.max(12, (p.handMins / max) * 100)}%` }} /><b>{p.byHand}</b></div>
        {p.where === "dashboard" ? <div className="r"><span>Dashboard</span><i /><b>a few taps</b></div> : <div className="r"><span>In Claude</span><i /><b>1 message</b></div>}
      </div>
      {p.where !== "dashboard" && <CopyPrompt text={p.prompt} where={p.id} />}
      {p.where === "dashboard" && <a className="m3-btn ghost" href={`/${p.id === "brandads" ? "brand-ads" : ""}`}>See how it works</a>}
      <p className={`m3-where ${p.where}`}>{WHERE_LABEL[p.where]}</p>
    </li>
  );
}
