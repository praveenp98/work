import { NextResponse } from "next/server";
import { FREE_AI, aiShoppingCheck, competitorCoverage, outsideCheck } from "@/lib/ai-ready";
import { asinFromLink, manualListing, readAmazonPage } from "@/lib/amazon-page";
import { brainOn } from "@/lib/brain";
import { clientIp, fromOurSite, looksLikeBot } from "@/lib/human";
import { allowShared } from "@/lib/limits";
import { SITE } from "@/lib/site";
import { trackServer } from "@/lib/track-server";

/**
 * Free AI shopping check, no login (/tools/ai-shopping-check, lib/ai-ready.ts).
 *  { op: "check", link, title?, bullets?, competitor? }  → the 20 questions, coverage, score, fixes (+ competitor)
 *  { op: "outside", brand, prompts }                       → "what Claude said today" for 3 shopper prompts
 * The listing comes from the one public product page (Dec 6 fallback rule: one request, no crawling, nothing kept),
 * or from the title and bullets the seller pastes when Amazon doesn't show the page. Nothing is saved.
 * Guards: a real tap from our own page (x-rocco-tap, Origin, no bot user agent); 3 checks + 3 outside checks a day
 * per IP and 150 checks a day for the whole site (lib/limits allowShared, across servers).
 */
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const DAY = 24 * 3_600_000;

type Body = { op?: string; link?: unknown; title?: unknown; bullets?: unknown; competitor?: unknown; brand?: unknown; prompts?: unknown };

export async function POST(req: Request) {
  const h = req.headers;
  const why = h.get("x-rocco-tap") !== "1" ? "no tap" : !fromOurSite(h, SITE.domain) ? "not from rocco.works" : looksLikeBot(h);
  if (why) return NextResponse.json({ ok: false, error: why }, { status: 403 });
  if (!brainOn()) return NextResponse.json({ ok: false, error: "The AI shopping check is resting right now. Try again later." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const ip = clientIp(h);

  if (b.op === "outside") {
    const brand = String(b.brand ?? "").trim().slice(0, 60);
    const prompts = (Array.isArray(b.prompts) ? b.prompts : []).map((p) => String(p).replace(/\s+/g, " ").trim().slice(0, 160)).filter(Boolean).slice(0, 3);
    if (!brand || !prompts.length) return NextResponse.json({ ok: false, error: "Type your brand name first." }, { status: 400 });
    if (!(await allowShared(`aifree:out:${ip}`, FREE_AI.perIpDay, DAY))) return NextResponse.json({ ok: false, error: `That's ${FREE_AI.perIpDay} brand checks today. Come back tomorrow.`, limit: true }, { status: 429 });
    const out = await outsideCheck(brand, prompts);
    if (!out) return NextResponse.json({ ok: false, error: "Claude didn't answer just now. Try again in a minute." }, { status: 502 });
    return NextResponse.json({ ok: true, outside: out });
  }

  const link = String(b.link ?? "").trim();
  const a = asinFromLink(link);
  const title = String(b.title ?? "").trim();
  const bullets = String(b.bullets ?? "").trim();
  if (!a && !title) return NextResponse.json({ ok: false, error: "Paste an Amazon product link (amazon.com/…/dp/B0…) or the ASIN." }, { status: 400 });
  if (!(await allowShared(`aifree:ip:${ip}`, FREE_AI.perIpDay, DAY))) return NextResponse.json({ ok: false, error: `That's ${FREE_AI.perIpDay} free checks today. Come back tomorrow, or connect Amazon to check every product.`, limit: true }, { status: 429 });
  if (!(await allowShared("aifree:all", FREE_AI.globalDay, DAY))) return NextResponse.json({ ok: false, error: "The free check has hit today's limit for everyone. Try again tomorrow.", limit: true }, { status: 429 });

  // The seller's own words win; otherwise the one public page.
  let listing = title ? manualListing(a?.asin ?? "TYPED", title, bullets) : null;
  let source: "page" | "typed" = "typed";
  if (!listing && a) {
    const r = await readAmazonPage(a.url);
    if (!r.ok) return NextResponse.json({ ok: false, manual: true, error: "Amazon didn't show that page to Rocco just now. Paste the title and bullets below and check again." }, { status: 422 });
    listing = r.listing; source = "page";
  }
  if (!listing || listing.title.length < 10) return NextResponse.json({ ok: false, manual: true, error: "Paste the product title (and the bullets) to check it." }, { status: 400 });

  const result = await aiShoppingCheck({ listing, source });
  if (!result) return NextResponse.json({ ok: false, error: "Rocco couldn't run the check just now. Try again in a minute." }, { status: 502 });

  const c = asinFromLink(String(b.competitor ?? "").trim());
  let competitorNote = "";
  if (c && c.asin !== a?.asin) {
    const r = await readAmazonPage(c.url);
    if (r.ok) { const comp = await competitorCoverage(result.questions, r.listing); if (comp) result.competitor = comp; else competitorNote = "Couldn't check the other product just now."; }
    else competitorNote = "Amazon didn't show the other product's page, so there's no side by side this time.";
  }
  trackServer("anon-ai-check", "ai_check_free", { score: result.score.answered, total: result.score.total, competitor: !!result.competitor });
  return NextResponse.json({ ok: true, result, competitorNote });
}
