import type { Listing } from "./listings";

/**
 * "Make images for any Amazon product link" (Dec 16, Praveen: a new-brand lead, demo before they connect).
 * The product isn't in the seller's connected account, so there is no official data for it: per the Dec 6 decision
 * (hard rule 6), Rocco reads the one public product page as the fallback. One request, no crawling, nothing stored
 * but the images Rocco makes. Preview only: nothing goes to any Amazon account from a link (the route refuses).
 * Pure parsing (parseAmazonPage) is tested in lib/amazon-page.test.ts.
 */
const HOSTS = /^(www\.)?amazon\.(com|ca|co\.uk|de|fr|it|es|in|com\.au|ae|sg|com\.mx|co\.jp|nl|se|pl|com\.br)$/i;

/** The ASIN and a clean product page URL from what the seller pasted (amzn links aren't followed: paste the full one). */
export function asinFromLink(raw: string): { asin: string; url: string } | null {
  const s = String(raw ?? "").trim();
  if (/^B0[A-Z0-9]{8}$/i.test(s)) return { asin: s.toUpperCase(), url: `https://www.amazon.com/dp/${s.toUpperCase()}` };
  let u: URL;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (!HOSTS.test(u.hostname)) return null;
  const m = u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|product)\/([A-Z0-9]{10})(?:[/?]|$)/i);
  if (!m) return null;
  const asin = m[1].toUpperCase();
  return { asin, url: `https://${u.hostname.replace(/^(?!www\.)/, "www.")}/dp/${asin}` };
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const strip = (s: string) => decode(s.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Title, bullets, brand and the product's own photos (largest size) from a product page's HTML. */
export function parseAmazonPage(html: string, asin: string): Pick<Listing, "title" | "bullets" | "brand" | "images" | "description"> | null {
  const title = strip(html.match(/<span[^>]*id="productTitle"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "");
  if (!title) return null;
  const block = html.match(/<div[^>]*id="feature-bullets"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i)?.[1] ?? html.match(/<ul[^>]*a-unordered-list[^>]*a-vertical[^>]*a-spacing-mini[^>]*>([\s\S]*?)<\/ul>/i)?.[1] ?? "";
  const bullets = [...block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => strip(m[1])).filter((b) => b.length > 3 && !/make sure this fits/i.test(b)).slice(0, 10);
  const brand = strip(html.match(/<a[^>]*id="bylineInfo"[^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? "").replace(/^(visit the|brand:)\s*/i, "").replace(/\s*store$/i, "") || undefined;
  const description = strip(html.match(/<div[^>]*id="productDescription"[^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? "").slice(0, 2000) || undefined;
  // The gallery's own photos: "hiRes" (or "large") in the page's image data, in gallery order, main image first.
  const imgs: string[] = [];
  const ids = new Set<string>();
  const add = (u: string) => {
    const x = u.replace(/\\\//g, "/");
    const id = x.match(/^https:\/\/m\.media-amazon\.com\/images\/I\/([A-Za-z0-9+%-]+)\./)?.[1];
    if (id && !ids.has(id)) { ids.add(id); imgs.push(x); }
  };
  // The gallery's data (colorImages): "hiRes" per photo in gallery order; "large" when a photo has no hi-res.
  for (const m of html.matchAll(/"hiRes"\s*:\s*"(https:[^"]+)"/g)) add(m[1]);
  if (!imgs.length) for (const m of html.matchAll(/"large"\s*:\s*"(https:[^"]+)"/g)) add(m[1]);
  if (!imgs.length) {
    const dyn = html.match(/id="landingImage"[^>]*data-a-dynamic-image="([^"]+)"/i)?.[1];
    if (dyn) { const keys = Object.keys(JSON.parse(decode(dyn)) as Record<string, unknown>); const big = keys.sort((a, b) => b.length - a.length)[0]; if (big) add(big); }
    const old = html.match(/data-old-hires="([^"]+)"/i)?.[1];
    if (old) add(old);
  }
  void asin;
  return { title: title.slice(0, 500), bullets, brand, description, images: imgs.slice(0, 9) };
}

/** Read the one public product page (8 s timeout). Null when Amazon didn't show it (a robot check, or not found). */
export async function readAmazonPage(link: string): Promise<{ ok: true; listing: Listing; url: string } | { ok: false; error: string }> {
  const a = asinFromLink(link);
  if (!a) return { ok: false, error: "Paste a full Amazon product link (amazon.com/…/dp/B0…) or the ASIN." };
  const html = await fetch(a.url, { redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "accept-language": "en-US,en;q=0.9", accept: "text/html" } })
    .then(async (r) => (r.ok ? (await r.text()).slice(0, 4_000_000) : null)).catch(() => null);
  const p = html ? parseAmazonPage(html, a.asin) : null;
  if (!p) return { ok: false, error: "Amazon didn't show that page to Rocco just now. Upload the product photos and paste the title and bullets below, then plan again." };
  return { ok: true, url: a.url, listing: { sku: `link-${a.asin}`, asin: a.asin, title: p.title, bullets: p.bullets, keywords: "", brand: p.brand, description: p.description, issues: [], status: [], images: p.images } };
}

/** The same listing from what the seller pasted by hand (when the page read didn't work). */
export function manualListing(asin: string, title: string, bullets: string): Listing {
  return { sku: `link-${asin}`, asin, title: title.trim().slice(0, 500), bullets: bullets.split(/\n+/).map((b) => b.replace(/^[-•*\s]+/, "").trim()).filter(Boolean).slice(0, 10), keywords: "", issues: [], status: [], images: [] };
}

export const isLinkSku = (sku: string) => sku.startsWith("link-");
