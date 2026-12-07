import type { MetadataRoute } from "next";
import { publicSourcingOn } from "@/lib/public-sourcing";
import { COMPETITORS } from "@/lib/compare";
import { ANSWERS } from "@/lib/answers";
import { GUIDES } from "@/lib/guides";
import { HELP } from "@/lib/help";
import { SITE } from "@/lib/site";
import { liveTools } from "@/lib/tools";
import { MAGNETS } from "@/lib/magnets";
import { SELL } from "@/lib/sell-data";
import { SELL_PUBLISHED } from "@/lib/sell";
import { MARKETS } from "@/lib/season";
import { ALL_PARTNER_PAGES } from "@/lib/partners";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE.url, lastModified: now, priority: 1 },
    ...liveTools().map((t) => ({ url: `${SITE.url}/tools/${t.slug}`, lastModified: now, priority: 0.9 })),
    { url: `${SITE.url}/rocco`, lastModified: now, priority: 0.5 },
    { url: `${SITE.url}/guides`, lastModified: now, priority: 0.8 },
    ...GUIDES.map((g) => ({ url: `${SITE.url}/guides/${g.slug}`, lastModified: new Date(g.updated), priority: 0.7 })),
    { url: `${SITE.url}/answers`, lastModified: now, priority: 0.8 },
    ...ANSWERS.map((a) => ({ url: `${SITE.url}/answers/${a.slug}`, lastModified: new Date(a.updated), priority: 0.8 })),
    { url: `${SITE.url}/pricing`, lastModified: now, priority: 0.8 },
    { url: `${SITE.url}/reseller`, lastModified: now, priority: 0.8 },
    { url: `${SITE.url}/agency`, lastModified: now, priority: 0.8 },
    { url: `${SITE.url}/compare/dr-ppc`, lastModified: now, priority: 0.8 },
    { url: `${SITE.url}/compare`, lastModified: now, priority: 0.7 },
    { url: `${SITE.url}/connector`, lastModified: now, priority: 0.7 },
    { url: `${SITE.url}/data-policy`, lastModified: now, priority: 0.6 },
    { url: `${SITE.url}/agent`, lastModified: now, priority: 0.4 },
    ...["claude", "chatgpt"].map((s) => ({ url: `${SITE.url}/compare/${s}`, lastModified: now, priority: 0.8 })),
    ...COMPETITORS.map((c) => ({ url: `${SITE.url}/compare/${c.slug}`, lastModified: now, priority: 0.7 })),
    { url: `${SITE.url}/demo`, lastModified: now, priority: 0.9 },
    { url: `${SITE.url}/free`, lastModified: now, priority: 0.9 },
    ...(SELL_PUBLISHED ? SELL : []).map((g) => ({ url: `${SITE.url}/sell-on-amazon${g.slug === "index" ? "" : `/${g.slug}`}`, lastModified: new Date(g.updated), priority: 0.9 })),
    ...MARKETS.map((m) => ({ url: `${SITE.url}/amazon-seller-calendar/${m.slug}`, lastModified: now, priority: 0.8 })),
    ...MAGNETS.map((m) => ({ url: `${SITE.url}/free/${m.slug}`, lastModified: now, priority: 0.9 })),
    { url: `${SITE.url}/free/black-friday-checklist`, lastModified: now, priority: 0.8 },
    ...(publicSourcingOn() ? [{ url: `${SITE.url}/free/sourcing-roi-check`, lastModified: now, priority: 0.9 }] : []), // hidden until a public account is set
    ...ALL_PARTNER_PAGES.map((p) => ({ url: `${SITE.url}${p.path}`, lastModified: now, priority: 0.5 })), // not /p/<code> (noindex)
    { url: `${SITE.url}/help`, lastModified: now, priority: 0.7 },
    ...HELP.map((h) => ({ url: `${SITE.url}/help/${h.slug}`, lastModified: new Date(h.updated), priority: 0.6 })),
    ...["privacy", "terms", "refunds"].map((p) => ({ url: `${SITE.url}/${p}`, lastModified: now, priority: 0.2 })),
  ];
}
