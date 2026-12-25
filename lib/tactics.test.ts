import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { rawMarkdown } from "./answers-md";
import { signLink } from "./agency/links";
import { buildServer } from "./mcp/server";
import { tacticAnswer } from "./mcp/tacticTools";
import type { Workspace } from "./store/types";
import { hasAccess } from "./access";
import { openForWorkspace, openWithKey, POSTS, readTacticFiles, TACTICS, tacticBySlug, unlockPath } from "./tactics";
import { postId, searchTactics, TACTIC_BUYERS, type TacticBuyer } from "./tactics-md";

const locked = TACTICS.find((t) => !t.free)!, other = TACTICS.filter((t) => !t.free)[1];
const secretParts = (t: typeof locked) => [t.prompt, ...t.steps, ...t.maths];

describe("tactics library files", () => {
  it("every file passes its checks", () => expect(readTacticFiles().filter((f) => f.problems.length).map((f) => `${f.file}: ${f.problems.join("; ")}`)).toEqual([]));
  it("slugs are unique and every seller type has a free one and a locked one", () => {
    expect(new Set(TACTICS.map((t) => t.slug)).size).toBe(TACTICS.length);
    for (const b of Object.keys(TACTIC_BUYERS) as TacticBuyer[]) for (const free of [true, false]) expect(TACTICS.some((t) => t.buyer === b && t.free === free), `${b} free=${free}`).toBe(true);
  });
  it("has no Markdown the page can't render", () => expect(TACTICS.flatMap((t) => [t.teaser, t.result, t.prompt, ...t.useWhen, ...t.skipWhen, ...t.steps, ...t.maths, ...t.watch].filter((x) => rawMarkdown(x) || x.includes("**")))).toEqual([]));
  it("every post in posts.json is a real post link to a live tactic", () => { for (const p of POSTS) { expect(postId(p.url), p.url).toBeTruthy(); expect(tacticBySlug(p.tactic), p.tactic).toBeTruthy(); } });
});

describe("paste the link you came from", () => {
  it("reads the same post from any form of its link", () => {
    for (const l of ["https://x.com/rocco/status/123456", "twitter.com/i/status/123456?s=20&t=abc", " https://mobile.twitter.com/a/status/123456/photo/1 "]) expect(postId(l)).toBe("x:123456");
    expect(postId("https://www.linkedin.com/posts/rocco_ads-activity-7400000000000000001-AbCd?utm_source=share")).toBe("li:7400000000000000001");
    expect(postId("https://www.linkedin.com/feed/update/urn:li:activity:7400000000000000001/")).toBe("li:7400000000000000001");
    expect(postId("https://www.instagram.com/p/DAb_1-x/?igsh=1")).toBe("ig:DAb_1-x");
    expect(postId("https://youtu.be/abcdefghijk?si=1")).toBe(postId("https://www.youtube.com/shorts/abcdefghijk"));
    for (const l of ["", "hello", "https://x.com/rocco", "https://evil.com/x.com/a/status/1", "javascript:alert(1)"]) expect(postId(l)).toBeNull();
  });
  it("opens only that post's tactic", () => {
    const posts = [{ url: "https://x.com/rocco/status/1", tactic: locked.slug }];
    const path = unlockPath("https://twitter.com/z/status/1?s=1", posts)!;
    const k = new URL(path, "https://x.y").searchParams.get("k");
    expect(openWithKey(locked, k)).toBe(true);
    expect(openWithKey(other, k)).toBe(false);
    expect(openWithKey(locked, null)).toBe(false);
    expect(openWithKey(locked, `${k}x`)).toBe(false);
    expect(openWithKey(locked, signLink("portal", { ws: locked.slug, v: 1 }))).toBe(false);
    expect(unlockPath("https://x.com/rocco/status/2", posts)).toBeNull();
  });
});

describe("amazon_tactics in the connector", () => {
  it("finds a tactic from the seller's own words", () => {
    const top = (q: string) => searchTactics(TACTICS, q).slice(0, 4).map((t) => t.slug);
    expect(top("client about to leave")).toContain("client-fade-score");
    expect(top("shortage claims refused")).toContain("wait-35-days-on-shortages");
    expect(top("running low on stock")).toContain("raise-price-as-stock-runs-low");
    expect(top("negate search terms after how many clicks")).toContain("clicks-before-you-negate");
    expect(tacticAnswer({ query: "zzzz qqqq" }).text).toMatch(/don't invent/);
  });
  it("never leaks a locked tactic; free ones are complete", () => {
    const l = tacticAnswer({ slug: locked.slug }).text, f = tacticBySlug("clicks-before-you-negate")!;
    for (const s of secretParts(locked)) expect(l).not.toContain(s);
    expect(l).toContain(locked.url);
    const text = tacticAnswer({ slug: f.slug }).text;
    for (const s of secretParts(f)) expect(text).toContain(s);
  });
  it("Hire Rocco and Agency open everything; other plans and expired teams don't", () => {
    const now = new Date().toISOString();
    const ws = (over: object) => ({ id: "w", createdAt: now, brands: {}, licensed: true, ...over }) as unknown as Workspace;
    expect(openForWorkspace(locked)).toBe(false);
    expect(openForWorkspace(locked, ws({}))).toBe(true);
    expect(openForWorkspace(locked, ws({ tier: "agency" }))).toBe(true);
    expect(openForWorkspace(locked, ws({ tier: "logs" }))).toBe(false);
    expect(openForWorkspace(locked, ws({ paidUntil: "2020-01-01T00:00:00Z" }))).toBe(false);
  });
  it("library buyers open everything until it runs out, and get no Rocco plan", () => {
    const ws = (days: number) => ({ id: "w", createdAt: "2026-01-01", brands: {}, tactics: [{ subscriptionId: "s", until: new Date(Date.now() + days * 86_400_000).toISOString() }] }) as unknown as Workspace;
    expect(openForWorkspace(locked, ws(5))).toBe(true);
    expect(openForWorkspace(locked, ws(-1))).toBe(false);
    expect(hasAccess(ws(5))).toBe(false);
  });
  it("is registered, read only, on the shared connector too", async () => {
    const [a, b] = InMemoryTransport.createLinkedPair(), client = new Client({ name: "t", version: "1" });
    await Promise.all([buildServer().connect(a), client.connect(b)]);
    expect((await client.listTools()).tools.find((t) => t.name === "amazon_tactics")?.annotations?.readOnlyHint).toBe(true);
    const r = (await client.callTool({ name: "amazon_tactics", arguments: { seller: "vendor" } })) as { content: { text: string }[] };
    expect(r.content[0].text).toContain("wait-35-days-on-shortages [open]");
    expect(r.content[0].text).not.toContain("client-fade-score");
  });
});
