/**
 * AI search measurement (docs/AEO-RESEARCH-2026-12.md, item A2).
 * - aiEngine(): visitors sent by an AI answer (referrer host or utm_source), so /admin/funnel groups them as "ai:<engine>".
 * - aiBot(): AI crawlers and AI user agents fetching a page (logged by proxy.ts as PostHog event "ai_bot_visit").
 * Pure and tested (lib/ai-traffic.test.ts).
 */
const ENGINES: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/(^|\.)claude\.ai$|(^|\.)anthropic\.com$/, "claude"],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$/, "gemini"],
  [/(^|\.)copilot\.microsoft\.com$|(^|\.)bing\.com\/chat/, "copilot"],
  [/(^|\.)you\.com$/, "you"],
  [/(^|\.)phind\.com$/, "phind"],
  [/(^|\.)meta\.ai$/, "meta"],
  [/(^|\.)grok\.com$|(^|\.)x\.ai$/, "grok"],
  [/(^|\.)deepseek\.com$/, "deepseek"],
  [/(^|\.)mistral\.ai$/, "mistral"],
];

/** The AI engine that sent a visitor, from the referrer host or a utm_source like "chatgpt.com"; null otherwise. */
export function aiEngine(refHost?: string | null, utmSource?: string | null): string | null {
  for (const v of [utmSource, refHost]) {
    const h = (v ?? "").trim().toLowerCase().replace(/^www\./, "");
    if (!h) continue;
    for (const [re, name] of ENGINES) if (re.test(h)) return name;
  }
  return null;
}

const BOTS: [RegExp, string][] = [
  [/OAI-SearchBot/i, "OAI-SearchBot"], [/ChatGPT-User/i, "ChatGPT-User"], [/GPTBot/i, "GPTBot"],
  [/Claude-SearchBot/i, "Claude-SearchBot"], [/Claude-User/i, "Claude-User"], [/ClaudeBot/i, "ClaudeBot"],
  [/Perplexity-User/i, "Perplexity-User"], [/PerplexityBot/i, "PerplexityBot"],
  [/Google-Extended/i, "Google-Extended"], [/GoogleOther/i, "GoogleOther"], [/Googlebot/i, "Googlebot"],
  [/bingbot/i, "Bingbot"], [/DuckAssistBot/i, "DuckAssistBot"], [/MistralAI-User/i, "MistralAI-User"],
  [/Meta-ExternalAgent/i, "Meta-ExternalAgent"], [/Amazonbot/i, "Amazonbot"], [/Applebot/i, "Applebot"],
  [/Bytespider/i, "Bytespider"], [/CCBot/i, "CCBot"], [/YouBot/i, "YouBot"],
];

/** Name of the AI crawler / search bot in a user agent, or null for people and unknown bots. */
export function aiBot(ua?: string | null): string | null {
  if (!ua) return null;
  for (const [re, name] of BOTS) if (re.test(ua)) return name;
  return null;
}
