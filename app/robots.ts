import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/", "/w/", "/mcp/", "/text", "/j/", "/oauth/", "/ingest/", "/admin/", "/c/", "/i/"];
  // AI answer engines are welcome on the public pages (answers, guides, tools): named so a blanket bot rule elsewhere
  // can't shut them out. Team pages, client portals and APIs stay closed to every crawler.
  const ai = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User", "Google-Extended"];
  return { rules: [{ userAgent: "*", allow: ["/", "/api/magnets/card"], disallow }, ...ai.map((userAgent) => ({ userAgent, allow: ["/", "/answers/", "/llms.txt", "/llms-full.txt"], disallow }))], sitemap: `${SITE.url}/sitemap.xml` };
}
