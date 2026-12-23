// Slideshow 1: "Amazon let an outside AI in". Run: node marketing/carousels/01-instinct/build.mjs
// Writes 10 PNGs (1080x1350 at 2x), a PDF for LinkedIn and a contact sheet to content/slideshows/01-instinct/.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "../../..");
const out = join(root, "content/slideshows/01-instinct"); mkdirSync(out, { recursive: true });
const b64 = (p) => readFileSync(join(root, p)).toString("base64");
const font = (f, w, file) => `@font-face{font-family:${f};font-weight:${w};src:url(data:font/woff;base64,${b64("lib/og-fonts/" + file)})}`;
const pose = (n) => `data:image/png;base64,${b64(`public/brand/rocco-${n}.png`)}`;

const C = { night: "#141b3f", deep: "#0c1129", ink: "#0f1735", paper: "#f2f4f9", white: "#fff", blue: "#3346f0", gold: "#f6c445", goldD: "#d99a16", green: "#2f9e6b", red: "#d63c3c", redD: "#a32636", muted: "#586178", line: "#cfd6e6" };

// ── drawing kit ──────────────────────────────────────────────────────────────
const ROPE_Y = 1130, EDGE_Y = 1192;
/** The rope enters and leaves every slide at the same height, so it runs on across the swipe. */
const rope = (posts = [270, 810], { post = C.gold, postD = C.goldD } = {}) => {
  const y = ROPE_Y, first = posts[0], last = posts.at(-1);
  let d = `M-20 ${EDGE_Y}L0 ${EDGE_Y}Q${first * 0.55} ${EDGE_Y} ${first} ${y}`;
  for (let i = 1; i < posts.length; i++) d += ` Q${(posts[i - 1] + posts[i]) / 2} ${y + 130} ${posts[i]} ${y}`;
  d += ` Q${last + (1080 - last) * 0.45} ${EDGE_Y} 1080 ${EDGE_Y}L1100 ${EDGE_Y}`;
  return `<path d="${d}" fill="none" stroke="${C.redD}" stroke-width="30" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C.red}" stroke-width="22" stroke-linecap="round" transform="translate(0,-3)"/>` +
    posts.map((x) => `<g transform="translate(${x},${y})"><rect x="-9" y="-10" width="18" height="120" fill="${post}"/><rect x="2" y="-10" width="7" height="120" fill="${postD}"/><ellipse cx="0" cy="112" rx="46" ry="12" fill="${postD}"/><ellipse cx="0" cy="107" rx="46" ry="12" fill="${post}"/><circle cy="-22" r="22" fill="${post}"/><circle cx="-7" cy="-29" r="6" fill="#fff" opacity=".7"/></g>`).join("");
};
const robot = (x, y, s, body, { eyes = "flat", arm = "", glow = false, dim = 1, face = "#0c1129" } = {}) => {
  const e = { flat: `<rect x="-40" y="-8" width="26" height="9" rx="4"/><rect x="14" y="-8" width="26" height="9" rx="4"/>`, happy: `<path d="M-42 2q14-22 28 0M14 2q14-22 28 0" fill="none" stroke-width="9" stroke-linecap="round"/>`, round: `<circle cx="-26" cy="-3" r="12"/><circle cx="26" cy="-3" r="12"/>`, side: `<circle cx="-14" cy="-3" r="11"/><circle cx="36" cy="-3" r="11"/>` }[eyes];
  const ec = glow ? C.gold : "#9fe8ff";
  return `<g transform="translate(${x},${y}) scale(${s})" opacity="${dim}">
  <line x1="0" y1="-78" x2="0" y2="-112" stroke="${body}" stroke-width="8"/><circle cy="-118" r="12" fill="${ec}"/>
  <rect x="-82" y="-20" width="18" height="40" rx="8" fill="${body}"/><rect x="64" y="-20" width="18" height="40" rx="8" fill="${body}"/>
  <rect x="-70" y="-78" width="140" height="128" rx="34" fill="${body}"/><rect x="-54" y="-46" width="108" height="72" rx="24" fill="${face}"/><g fill="${ec}" stroke="${ec}" stroke-width="0" ${eyes === "happy" ? 'style="stroke-width:9"' : ""}>${e}</g>
  <rect x="-16" y="50" width="32" height="18" fill="#7d88a8"/>
  <path d="M-62 98a34 34 0 0 1 34-34h56a34 34 0 0 1 34 34v88a26 26 0 0 1-26 26h-72a26 26 0 0 1-26-26z" fill="${body}"/><rect x="-30" y="100" width="60" height="40" rx="10" fill="#fff" opacity=".22"/>
  <rect x="-44" y="208" width="30" height="46" rx="12" fill="#58648a"/><rect x="14" y="208" width="30" height="46" rx="12" fill="#58648a"/>
  ${arm || `<rect x="-90" y="84" width="24" height="92" rx="12" fill="${body}"/><rect x="66" y="84" width="24" height="92" rx="12" fill="${body}"/>`}</g>`;
};
const tick = (x, y, s = 1, c = C.green) => `<g transform="translate(${x},${y}) scale(${s})"><circle r="34" fill="${c}"/><path d="M-15 1l10 11 20-23" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const cross = (x, y, s = 1) => `<g transform="translate(${x},${y}) scale(${s})"><circle r="34" fill="${C.red}"/><path d="M-12-12l24 24M12-12l-24 24" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g>`;
const svg = (s) => `<svg class="art" viewBox="0 0 1080 1350" width="1080" height="1350">${s}</svg>`;
const t = (x, y, w, cls, html, st = "") => `<div class="t ${cls}" style="left:${x}px;top:${y}px;width:${w}px;${st}">${html}</div>`;
const rocco = (p, x, y, h, st = "") => `<img src="${pose(p)}" style="position:absolute;left:${x}px;top:${y}px;height:${h}px;${st}">`;

// ── slides ───────────────────────────────────────────────────────────────────
const S = [];
S.push({ bg: C.night, fg: "#fff", body:
  svg(`<defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.gold}" stop-opacity=".95"/><stop offset="1" stop-color="${C.gold}" stop-opacity=".55"/></linearGradient></defs>
  <rect y="620" width="1080" height="730" fill="${C.deep}"/>
  <rect x="640" y="560" width="380" height="650" rx="16" fill="#26305f"/><path d="M676 1210V680a154 100 0 0 1 308 0v530z" fill="url(#beam)"/>
  <path d="M676 1210h308l150 140H470z" fill="${C.gold}" opacity=".22"/>
  <rect x="700" y="578" width="260" height="0"/>
  ${robot(830, 950, 1.0, C.blue, { eyes: "happy", glow: true, arm: `<rect x="-90" y="84" width="24" height="92" rx="12" fill="${C.blue}"/><rect x="66" y="10" width="24" height="96" rx="12" fill="${C.blue}" transform="rotate(24 78 96)"/>` })}
  ${robot(90, 1000, .8, "#7682a8", { dim: .75 })}${robot(268, 1000, .8, "#8a94b8", { eyes: "side", dim: .85 })}${robot(450, 1000, .8, "#7682a8", { eyes: "side" })}
  ${rope([170, 560])}`) +
  t(80, 96, 920, "h", `Amazon kept outside AI shoppers out.<br><em>Then it let one in.</em>`, "font-size:104px") });

const picks = [["Grill tongs", C.gold, "M-12 20L5-20M12 20L-5-20"], ["Spice set", C.green, "M-15 22v-32h30v32zM-8-10v-11h16v11"], ["BBQ fork", C.red, "M0 24V-2M-12-22v10a12 10 0 0 0 24 0v-10M0-22V-2"]];
S.push({ bg: C.blue, fg: "#fff", body:
  svg(`<rect x="170" y="440" width="740" height="808" rx="80" fill="${C.deep}"/><rect x="194" y="464" width="692" height="760" rx="58" fill="${C.paper}"/><rect x="465" y="484" width="150" height="28" rx="14" fill="${C.deep}"/>
  <rect x="370" y="560" width="480" height="150" rx="38" fill="${C.blue}"/><path d="M800 700l58 28-8-66z" fill="${C.blue}"/>
  <rect x="230" y="742" width="430" height="82" rx="34" fill="#fff"/>
  ${picks.map(([, c, d], i) => `<rect x="230" y="${842 + i * 104}" width="560" height="92" rx="24" fill="#fff"/><rect x="244" y="${854 + i * 104}" width="68" height="68" rx="16" fill="${c}"/><path transform="translate(278,${888 + i * 104})" d="${d}" stroke="${i ? "#fff" : C.ink}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M738 ${874 + i * 104}l14 14-14 14" stroke="${C.muted}" stroke-width="6" fill="none" stroke-linecap="round"/>`).join("")}
  ${rope([110, 970])}`) +
  t(80, 84, 940, "h", `It's called Instinct. You text it.`, "font-size:96px;width:760px") +
  t(80, 304, 920, "b", `Since December 21, it can answer with products from Amazon.`, "font-size:42px") +
  t(406, 584, 420, "msg", `gift for my dad. he grills. under $50`, "color:#fff;font-size:38px") + t(262, 760, 400, "msg", `3 picks from Amazon:`, `color:${C.ink}`) +
  picks.map(([n], i) => t(336, 862 + i * 104, 380, "msg", `<b>${n}</b>`, `color:${C.ink};font-size:38px`)).join("") +
  t(290, 1287, 500, "s", `Drawing, not a screenshot`, `font-size:26px;text-align:center`), foot: "#fff" });

const stops = [["You text Instinct", "“gift for my dad, he grills”"], ["Instinct asks Alexa for Shopping", "Amazon's own shopping AI"], ["Alexa searches Amazon", "your product is somewhere in here"], ["You get picks and a link", "back in the same chat"], ["You pay on Amazon", "not inside the chat"]];
S.push({ bg: C.paper, fg: C.ink, body:
  svg(`<path d="M150 420V1030" stroke="${C.red}" stroke-width="22"/><path d="M150 1020 Q150 1150 -40 1150" stroke="none" fill="none"/>
  ${stops.map((_, i) => `<circle cx="150" cy="${420 + i * 152}" r="50" fill="${i === 1 ? C.blue : C.white}" stroke="${i === 1 ? C.blue : C.ink}" stroke-width="8"/>`).join("")}
  <rect x="226" y="504" width="780" height="138" rx="30" fill="${C.blue}"/><path d="M230 556l-26 16 26 16z" fill="${C.blue}"/>
  ${rope([540])}`) +
  t(80, 90, 940, "h", `What happens after you hit send`, "font-size:92px") +
  stops.map(([a, b], i) => t(100, 390 + i * 152, 100, "num", i + 1, `color:${i === 1 ? "#fff" : C.ink}`) + t(252, 372 + i * 152, 740, "b", `<b>${a}</b><br><span>${b}</span>`, `font-size:42px;line-height:1.24;${i === 1 ? "color:#fff;top:522px" : ""}`)).join("") });

S.push({ bg: C.gold, fg: C.ink, body:
  svg(`${robot(230, 800, 1.45, C.blue, { eyes: "side", arm: `<rect x="-90" y="84" width="24" height="92" rx="12" fill="${C.blue}"/><rect x="58" y="82" width="104" height="26" rx="13" fill="${C.blue}"/>` })}
  <g transform="translate(850,800) scale(-1,1)">${robot(0, 0, 1.45, C.ink, { eyes: "side", face: "#33406f", arm: `<rect x="-90" y="84" width="24" height="92" rx="12" fill="${C.ink}"/><rect x="58" y="82" width="104" height="26" rx="13" fill="${C.ink}"/>` })}</g>
  <g transform="translate(540,890) rotate(-4)"><rect x="-150" y="-190" width="300" height="330" rx="10" fill="#fff"/><path d="M-150-120h300" stroke="${C.red}" stroke-width="4"/></g>
  ${rope([110, 970], { post: C.ink, postD: "#05081a" })}`) +
  t(80, 90, 930, "h", `Two AIs talk about your product before a human sees it.`, "font-size:92px") +
  t(80, 420, 900, "b", `One knows the shopper. The other knows Amazon. So your product needs to be easy to describe.`) +
  t(408, 716, 270, "note", `<b>Looking for</b><br>gift for a dad<br>who grills<br>under $50`, "transform:rotate(-4deg)") });

const yes = ["US only", "No Amazon login needed to browse", "You check out on Amazon", "First outside AI that Amazon has approved"];
S.push({ bg: "#a9e6f7", fg: C.ink, body:
  svg(`${yes.map((_, i) => `<rect x="80" y="${390 + i * 166}" width="${i === 3 ? 700 : 920}" height="136" rx="30" fill="#fff"/>${tick(158, 458 + i * 166, 1.05)}`).join("")}${rope([120, 620])}`) +
  t(80, 90, 920, "h", `What we know for sure`, "font-size:104px;width:800px") +
  yes.map((y, i) => t(228, (i === 3 ? 408 : 434) + i * 166, i === 3 ? 520 : 750, "b", `<b>${y}</b>`, `color:${C.ink};font-size:42px;line-height:1.18`)).join("") + rocco("wave", 760, 850, 400) });

const no = [["How it picks products", ""], ["How many people use it", ""], ["Where ads show up", "Reports disagree, and Amazon's post doesn't mention ads."]];
S.push({ bg: C.deep, fg: "#fff", body:
  svg(`${no.map((_, i) => `<g transform="translate(140,${492 + i * 150})"><circle r="46" fill="none" stroke="${C.gold}" stroke-width="7" stroke-dasharray="14 11"/></g>`).join("")}
  ${rope([540])}`) +
  t(80, 90, 920, "h", `What nobody can tell you yet`, "font-size:104px") +
  no.map(([a, b], i) => t(110, 460 + i * 150, 60, "num", "?", `color:${C.gold}`) + t(228, (b ? 440 : 464) + i * 150, 740, "b", `<b>${a}</b>${b ? `<br><span style="font-size:36px">${b}</span>` : ""}`, "font-size:46px")).join("") +
  t(80, 960, 700, "b", `Selling “Instinct optimization”? <em>You're guessing.</em>`, "font-size:48px;font-weight:600;line-height:1.2") + rocco("judge", 770, 838, 400) });

S.push({ bg: C.paper, fg: C.ink, body:
  svg(`<rect x="330" y="560" width="420" height="500" rx="36" fill="#d9deea"/><rect x="330" y="548" width="420" height="500" rx="36" fill="#fff"/>
  <circle cx="540" cy="600" r="13" fill="${C.line}"/><path d="M533 600h14" stroke="${C.muted}" stroke-width="4"/><circle cx="540" cy="996" r="13" fill="${C.line}"/><path d="M540 989v14" stroke="${C.muted}" stroke-width="4"/>
  <rect x="480" y="690" width="120" height="216" rx="16" fill="none" stroke="${C.line}" stroke-width="7" stroke-dasharray="16 13"/>
  ${rope([120, 960])}`) +
  t(80, 90, 930, "h", `There's no switch for sellers.`, "font-size:104px") +
  t(80, 350, 920, "b", `Amazon hasn't announced any way to sign up. What you can fix today is the facts on your product page.`) +
  t(330, 928, 420, "s", `switch goes here`, `text-align:center;color:${C.muted}`) });

const facts = [["Stainless", "Title", 1], ["Works on induction", "Photo 4, tiny icon", 0], ["Oven safe to 500°F", "Bullet 2", 1], ["Under $60", "Price", 1]];
S.push({ bg: C.white, fg: C.ink, body:
  svg(`<rect x="80" y="276" width="920" height="250" rx="44" fill="${C.blue}"/><path d="M910 516l84 40-14-90z" fill="${C.blue}"/>
  ${facts.map(([, , ok], i) => `<rect x="80" y="${590 + i * 128}" width="920" height="108" rx="24" fill="${ok ? "#eff8f4" : "#fdecec"}"/>${ok ? tick(142, 644 + i * 128, .82) : cross(142, 644 + i * 128, .82)}`).join("")}
  ${rope([540])}`) +
  t(80, 84, 920, "h", `The 10-minute test`, "font-size:100px") +
  t(80, 208, 920, "b", `Write what a shopper would text. Then find each fact.`, "font-size:36px") +
  t(124, 306, 840, "b", `“<u>Stainless</u> pan that <u>works on induction</u>, <u>oven safe to 500</u>, <u style="white-space:nowrap">under $60</u>”`, "color:#fff;font-size:46px;line-height:1.42;font-weight:600") +
  facts.map(([a, b, ok], i) => t(204, 618 + i * 128, 420, "b", `<b>${a}</b>`, "font-size:40px") + t(570, 622 + i * 128, 400, "s", b, `text-align:right;font-size:36px;color:${ok ? "#0b7853" : "#a32636"};font-weight:600`)).join("") });

S.push({ bg: C.blue, fg: "#fff", body:
  svg(`<rect x="80" y="440" width="400" height="440" rx="32" fill="#fff"/><g transform="translate(268,590)"><ellipse rx="112" ry="30" cy="-50" fill="#58648a"/><path d="M-112-50v44a112 40 0 0 0 224 0v-44" fill="#7d88a8"/><ellipse rx="96" ry="22" cy="-50" fill="#26305f"/><rect x="106" y="-46" width="92" height="22" rx="11" fill="${C.ink}"/></g>
  <circle cx="150" cy="742" r="21" fill="none" stroke="${C.muted}" stroke-width="4"/><path d="M142 742a4 4 0 0 1 8 0 4 4 0 0 0 8 0" fill="none" stroke="${C.muted}" stroke-width="3"/>
  <circle cx="150" cy="742" r="44" fill="none" stroke="${C.red}" stroke-width="7"/><path d="M184 770l26 22" stroke="${C.red}" stroke-width="7" stroke-linecap="round"/>
  <path d="M504 660h54m-22-24l24 24-24 24" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="586" y="440" width="414" height="440" rx="32" fill="#fff"/>${tick(636, 520, .7)}
  <rect x="610" y="752" width="330" height="16" rx="8" fill="${C.line}"/><rect x="610" y="790" width="270" height="16" rx="8" fill="${C.line}"/>
  ${rope([120, 620])}`) +
  t(80, 90, 940, "h", `The red cross is your job this week.`, "font-size:104px") +
  t(226, 762, 230, "s", `photo 4, induction icon`, `color:${C.ink};font-size:32px`) + t(684, 494, 260, "s", `<b>Bullet 1</b>`, `color:${C.ink};font-size:36px`) + t(612, 574, 370, "b", `Works on induction, gas and electric stoves.`, `color:${C.ink};font-weight:600;font-size:42px;line-height:1.25`) +
  t(80, 930, 920, "b", `A person might squint at your photo. Don't count on a machine doing it.`, "font-size:44px") });

const steps = ["Pick your best seller", "Write the text a shopper would send", "Find each fact on your listing, in words", "Add what's missing to a bullet"];
S.push({ bg: C.night, fg: "#fff", body:
  svg(`${steps.map((_, i) => `<rect x="80" y="${370 + i * 128}" width="920" height="112" rx="26" fill="#26305f"/><circle cx="142" cy="${426 + i * 128}" r="34" fill="${C.gold}"/>`).join("")}${rope([110, 610])}`) +
  t(80, 90, 920, "h", `Save this. Do it today.`, "font-size:100px") +
  steps.map((s, i) => t(112, 397 + i * 128, 60, "num", i + 1, `color:${C.ink};font-size:46px`) + t(204, 398 + i * 128, 780, "b", `<b>${s}</b>`, "font-size:40px")).join("") +
  t(80, 920, 640, "b", `I'm Rocco. I read the Amazon news so you can sell.`, "font-size:44px") + rocco("party", 730, 846, 400) });

const css = `${font("Raleway", 500, "raleway-500.woff")}${font("Raleway", 600, "raleway-600.woff")}${font("Inter", 400, "inter-400.woff")}${font("Inter", 600, "inter-600.woff")}
*{box-sizing:border-box;margin:0}body{width:1080px}@page{size:1080px 1350px;margin:0}
.slide{position:relative;width:1080px;height:1350px;overflow:hidden;page-break-after:always;font-family:Inter,sans-serif}
.art{position:absolute;inset:0}.t{position:absolute}.h{font-family:Raleway;font-weight:600;line-height:1.02;letter-spacing:-.035em;font-feature-settings:"lnum";text-wrap:balance}
.b{font-size:44px;line-height:1.34;letter-spacing:-.012em}.s{font-size:32px;line-height:1.35}b{font-weight:600}em{font-style:normal;color:${C.gold}}
.msg{font-size:36px;line-height:1.28}.num{font-family:Raleway;font-weight:600;font-size:52px;line-height:1.15;text-align:center;font-feature-settings:"lnum"}
.note{font-size:36px;line-height:1.5;color:${C.ink}}u{text-decoration-color:${C.gold};text-decoration-thickness:5px;text-underline-offset:9px}
.f{position:absolute;left:80px;right:80px;bottom:26px;display:flex;justify-content:space-between;font-size:28px;font-weight:600}`;
const html = `<!doctype html><meta charset="utf8"><style>${css}</style>` + S.map((s, i) => `<section class="slide" style="background:${s.bg};color:${s.fg}">${s.body}<div class="f" style="${i ? "" : "color:#fff"}"><span>rocco.works</span><span>${i + 1} / ${S.length}</span></div></section>`).join("");

const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
await pg.setContent(html); await pg.evaluate(() => document.fonts.ready);
const el = await pg.$$(".slide");
for (let i = 0; i < el.length; i++) await el[i].screenshot({ path: join(out, `${String(i + 1).padStart(2, "0")}.png`) });
await pg.pdf({ path: join(out, "amazon-instinct.pdf"), width: "1080px", height: "1350px", printBackground: true });
await b.close();
