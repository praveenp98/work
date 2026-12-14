/**
 * The seller's own brand page, read when they paste its link in "Anything Rocco should know?" (Praveen, Dec 14:
 * "make the A+ exactly like the website"). Rocco reads the page's sections, wording and photos so the A+ and listing
 * images follow the brand's look and story. Only a page the seller pasted; never Amazon (CLAUDE.md rule 6).
 * The facts on the A+ still come from the Amazon listing: a website often has prices, reviews and offers that A+ can't
 * show, or describes a different pack (a subscription) than the Amazon product.
 */
export interface BrandSite { url: string; title: string; sections: string[]; images: { url: string; alt: string }[] }

const BLOCKED_HOSTS = /(^|\.)(amazon\.[a-z.]+|amzn\.[a-z]+|a\.co|localhost|internal|local)$/i;

/** Links in the seller's note that Rocco may read (https/http, a public host, not Amazon). */
export function brandUrls(note?: string): string[] {
  const out: string[] = [];
  for (const m of (note ?? "").matchAll(/\bhttps?:\/\/[^\s<>"')]+/gi)) {
    try {
      const u = new URL(m[0].replace(/[.,;]+$/, ""));
      if (BLOCKED_HOSTS.test(u.hostname) || /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname) || u.hostname.includes(":") || !u.hostname.includes(".")) continue;
      u.protocol = "https:";
      if (!out.includes(u.toString())) out.push(u.toString());
    } catch { /* not a link */ }
  }
  return out.slice(0, 2);
}

const ent = (s: string) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&#8217;/g, "’").replace(/&lsquo;/g, "‘").replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, "-").replace(/&bull;/g, "•").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/**
 * The page's visible text in order (deduplicated lines), and its content photos. Pure.
 * Lines are grouped into sections: a short line (a heading) starts a new section.
 */
export function parseBrandPage(html: string, base: string): BrandSite {
  const title = ent((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim()).slice(0, 140);
  let body = html.replace(/<(script|style|svg|noscript|template|iframe)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const main = body.search(/<main\b/i);
  if (main > 0) body = body.slice(main);
  body = body.replace(/<footer\b[\s\S]*$/i, " ");
  const lines: string[] = [];
  for (const raw of body.replace(/<br\s*\/?>/gi, " ").split(/<[^>]+>/)) {
    const l = ent(raw).replace(/\s+/g, " ").trim();
    if (l.length < 3 || /^[\d\s$.,/%:•-]+$/.test(l) || lines.includes(l)) continue;
    lines.push(l.slice(0, 400));
  }
  const sections: string[] = [];
  let cur: string[] = [];
  const flush = () => { if (cur.length) sections.push(cur.join(" | ")); cur = []; };
  for (const l of lines) {
    const heading = l.length <= 70 && !/[.!?]$/.test(l) && cur.join(" ").length > 120;
    if (heading) flush();
    cur.push(l);
  }
  flush();
  const images: { url: string; alt: string }[] = [];
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = ent(tag.match(/\s(?:data-src|src)=["']([^"']+)["']/i)?.[1] ?? tag.match(/\ssrcset=["']([^"'\s]+)/i)?.[1] ?? "");
    const alt = ent(tag.match(/\salt=["']([^"']*)["']/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
    // Content photos only: no icons, logos, stars, payment marks, placeholders or stock-photo fillers.
    if (!src || src.startsWith("data:") || /\.(svg|gif)(\?|$)|unsplash\.com|pexels\.com|placeholder/i.test(src)) continue;
    if (/\b(logo|icon|stars?|payment|placeholder|checkmark|badge|avatar|flag|arrow)\b/i.test(`${alt} ${src}`)) continue;
    try {
      const u = new URL(src.startsWith("//") ? `https:${src}` : src, base);
      u.protocol = "https:";
      // Shopify-style size suffixes: ask for a mid size (the model needs to see the look, not the pixels).
      const url = u.toString().replace(/_(\d{2,4})x(\d{2,4})?(?=\.(jpe?g|png|webp))/i, "_800x");
      if (!images.some((x) => x.url === url)) images.push({ url, alt: alt.slice(0, 160) });
    } catch { /* skip */ }
  }
  return { url: base, title, sections: sections.slice(0, 30).map((s) => s.slice(0, 700)), images: [...images.filter((i) => i.alt), ...images.filter((i) => !i.alt)].slice(0, 16) };
}

/** Fetch and read one brand page (8 s, 3 MB). Null when it can't be read. */
export async function readBrandSite(url: string): Promise<BrandSite | null> {
  try {
    const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; RoccoBot/1.0; +https://rocco.works)", accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!r.ok || !/html/i.test(r.headers.get("content-type") ?? "html")) return null;
    const finalHost = new URL(r.url || url).hostname;
    if (BLOCKED_HOSTS.test(finalHost)) return null;
    const html = (await r.text()).slice(0, 3_000_000);
    const site = parseBrandPage(html, r.url || url);
    return site.sections.length ? site : null;
  } catch {
    return null;
  }
}

/** The brand page as planner input (text part). */
export function brandSiteText(s: BrandSite): string {
  return [`Brand page the seller wants matched: ${s.url}`, s.title ? `Page title: ${s.title}` : "", `Its sections, top to bottom (visible text; "|" separates lines):`, ...s.sections.map((x, i) => `${i + 1}. ${x}`), s.images.some((i) => i.alt) ? `Photos on the page (in order): ${s.images.filter((i) => i.alt).map((i) => i.alt).join(" / ")}` : ""].filter(Boolean).join("\n").slice(0, 11000);
}
