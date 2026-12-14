import type { Concept } from "./creative";

/**
 * The A+ page as shoppers see it under the listing, as one HTML string (escaped): the in-Claude preview (the Rocco
 * connector's MCP App, lib/mcp/aplusTools.ts) and the web preview link (app/aplus-preview) both show this. Same five
 * modules, in the same order, as the page Rocco publishes (lib/aplus-images.ts) and the dashboard preview (ImageStudio).
 */
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function aplusPageHtml(concepts: Concept[], pic: (slot: string) => string | undefined): string {
  const by = (slot: string) => concepts.find((c) => c.slot === slot);
  const img = (c: Concept | undefined, ratio: string) => { const u = c && pic(c.slot); return u ? `<img src="${esc(u)}" alt="${esc(c!.headline || c!.title)}" style="aspect-ratio:${ratio}">` : `<div class="ap-ph" style="aspect-ratio:${ratio}">Not made yet</div>`; };
  const row = (slots: string[], four: boolean) => {
    const cs = slots.map(by);
    if (!cs.every(Boolean)) return "";
    const items = cs.map((c) => `<div>${img(c, "1 / 1")}<b>${esc(c!.headline)}</b><p>${esc(c!.body)}</p></div>`).join("");
    return `<div class="ap-three${four ? " ap-four" : ""}"><h4>${esc(cs[0]!.section || cs[0]!.headline)}</h4><div>${items}</div></div>`;
  };
  const hero = by("banner");
  const parts = [
    hero ? `<div class="ap-hero">${img(hero, "970 / 600")}<h4>${esc(hero.headline)}</h4>${hero.body ? `<p>${esc(hero.body)}</p>` : ""}</div>` : "",
    row(["feature1", "feature2", "feature3"], false),
    row(["step1", "step2", "step3", "step4"], true),
    ...(["story", "story2"] as const).map((k) => { const c = by(k); return c ? `<div class="ap-side${k === "story2" ? " ap-right" : ""}">${img(c, "1 / 1")}<div><b>${esc(c.headline)}</b><p>${esc(c.body)}</p></div></div>` : ""; }),
  ];
  return `<div class="ap-page">${parts.join("")}</div>`;
}

/** The page's own styles (the iframe in Claude and the preview link have no site stylesheet). */
export const APLUS_PAGE_CSS = `.ap-page{max-width:970px;margin:0 auto;display:grid;gap:28px;font-family:Arial,Helvetica,sans-serif;color:#0f1111}
.ap-page img,.ap-ph{width:100%;display:block;object-fit:cover;background:#f3f3f3;border-radius:4px}
.ap-ph{display:grid;place-items:center;color:#888;font-size:13px}
.ap-hero h4{margin:10px 0 4px;font-size:21px}.ap-hero p{margin:0;font-size:14px;line-height:1.5}
.ap-three h4{margin:0 0 10px;font-size:19px;text-align:center}
.ap-three>div{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.ap-four>div{grid-template-columns:repeat(4,1fr)}
.ap-three b,.ap-side b{display:block;margin:8px 0 2px;font-size:15px}.ap-three p,.ap-side p{margin:0;font-size:13.5px;line-height:1.45}
.ap-side{display:grid;grid-template-columns:minmax(120px,300px) 1fr;gap:18px;align-items:center}
.ap-side.ap-right{grid-template-columns:1fr minmax(120px,300px)}.ap-side.ap-right>:first-child{order:2}
@media (max-width:640px){.ap-three>div{grid-template-columns:1fr}.ap-four>div{grid-template-columns:1fr 1fr}.ap-side,.ap-side.ap-right{grid-template-columns:1fr}.ap-side.ap-right>:first-child{order:0}}`;
