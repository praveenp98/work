import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const checks: unknown[] = [];
vi.mock("./ai-ready", async (orig) => ({
  ...(await orig<typeof import("./ai-ready")>()),
  aiShoppingCheck: vi.fn(async (o: unknown) => { checks.push(o); return { questions: [], checks: [], score: { answered: 3, half: 1, missing: 16, total: 20, points: 3.5, pct: 18 } }; }),
}));
vi.mock("./amazon-page", async (orig) => ({
  ...(await orig<typeof import("./amazon-page")>()),
  readAmazonPage: vi.fn(async () => ({ ok: false, error: "blocked" })),
}));

import { POST } from "../app/api/free/ai-check/route";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const req = (body: object, h: Record<string, string> = {}) => POST(new Request("https://rocco.works/api/free/ai-check", { method: "POST", headers: { "user-agent": iphone, origin: "https://rocco.works", "x-rocco-tap": "1", "x-forwarded-for": "9.9.9.9", "content-type": "application/json", ...h }, body: JSON.stringify(body) }));

beforeEach(() => { checks.length = 0; vi.stubEnv("ANTHROPIC_API_KEY", "k"); });
afterEach(() => vi.unstubAllEnvs());

describe("free AI shopping check route", () => {
  it("only answers a real tap from our own page", async () => {
    expect((await req({ op: "check", link: "B0TESTBRD1" }, { "x-rocco-tap": "0" })).status).toBe(403);
    expect((await req({ op: "check", link: "B0TESTBRD1" }, { origin: "https://evil.example" })).status).toBe(403);
    expect(checks).toHaveLength(0);
  });

  it("asks for the text when Amazon doesn't show the page, checks what was pasted, and stops after 3 a day", async () => {
    const blocked = await req({ op: "check", link: "B0TESTBRD1" }, { "x-forwarded-for": "1.2.3.4" });
    expect(blocked.status).toBe(422);
    expect((await blocked.json()).manual).toBe(true);
    const typed = await req({ op: "check", link: "B0TESTBRD1", title: "Oak & Ember Bamboo Cutting Board, Large", bullets: "Juice groove\nKnife friendly" }, { "x-forwarded-for": "1.2.3.4" });
    expect(typed.status).toBe(200);
    expect((checks[0] as { source: string; listing: { bullets: string[] } }).source).toBe("typed");
    expect((checks[0] as { listing: { bullets: string[] } }).listing.bullets).toEqual(["Juice groove", "Knife friendly"]);
    await req({ op: "check", title: "Another long enough product title" }, { "x-forwarded-for": "1.2.3.4" });
    expect((await req({ op: "check", title: "Fourth long enough product title" }, { "x-forwarded-for": "1.2.3.4" })).status).toBe(429);
  });

  it("is off without Claude", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await req({ op: "check", link: "B0TESTBRD1" }, { "x-forwarded-for": "5.5.5.5" })).status).toBe(503);
  });
});
