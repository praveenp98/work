import { describe, expect, it } from "vitest";
import { aiBot, aiEngine } from "./ai-traffic";

describe("AI traffic", () => {
  it("names the AI engine from the referrer or utm_source", () => {
    expect(aiEngine("chatgpt.com")).toBe("chatgpt");
    expect(aiEngine(null, "chatgpt.com")).toBe("chatgpt");
    expect(aiEngine("www.perplexity.ai")).toBe("perplexity");
    expect(aiEngine("claude.ai")).toBe("claude");
    expect(aiEngine("gemini.google.com")).toBe("gemini");
    expect(aiEngine("copilot.microsoft.com")).toBe("copilot");
    expect(aiEngine("google.com")).toBeNull();
    expect(aiEngine("notchatgpt.com")).toBeNull();
    expect(aiEngine(null, null)).toBeNull();
  });
  it("names AI crawlers from the user agent", () => {
    expect(aiBot("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot")).toBe("OAI-SearchBot");
    expect(aiBot("Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)")).toBe("Claude-User");
    expect(aiBot("Mozilla/5.0 (compatible; PerplexityBot/1.0)")).toBe("PerplexityBot");
    expect(aiBot("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari/605.1.15")).toBeNull();
  });
});
