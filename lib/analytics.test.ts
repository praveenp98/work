import { describe, expect, it, vi } from "vitest";
import { isChunkError, isLinkScanner, isNoise, pageviewProps, scrub } from "./analytics";

describe("analytics never sends private team links", () => {
  it("scrubs team keys from URLs", () => {
    expect(scrub("https://rocco.works/w/rw_AbC123xyz456/log?brand=x")).toBe("https://rocco.works/w/[team]/log?brand=x");
    expect(scrub("https://rocco.works/mcp/rw_AbC123xyz456")).toBe("https://rocco.works/mcp/[team]");
    expect(scrub("https://rocco.works/admin?key=SECRET&email=a")).toBe("https://rocco.works/admin?key=[x]&email=a");
    expect(scrub("https://rocco.works/pricing")).toBe("https://rocco.works/pricing");
  });
});

describe("noise filter, bot marking and page views (Dec 3 review items 8-10, 25)", () => {
  it("filters link-scanner and EmptyRanges noise, but not real errors", () => {
    expect(isNoise("Object Not Found Matching Id:3, MethodName:update, ParamCount:4")).toBe(true);
    expect(isNoise("ReferenceError: Can't find variable: EmptyRanges")).toBe(true);
    expect(isNoise("TypeError: x is undefined")).toBe(false);
    expect(isLinkScanner("Object Not Found Matching Id:3, MethodName:update")).toBe(true);
    expect(isLinkScanner("Can't find variable: EmptyRanges")).toBe(false); // real Safari users, not bots
  });
  it("spots chunk load errors (error event or rejected import)", () => {
    expect(isChunkError("ChunkLoadError: Loading chunk 123 failed.")).toBe(true);
    expect(isChunkError("Failed to load chunk /_next/static/chunks/abc.js")).toBe(true);
    expect(isChunkError("TypeError: foo")).toBe(false);
  });
  it("never sends /admin page views; marks team pages as app", () => {
    expect(pageviewProps("/admin")).toBeNull();
    expect(pageviewProps("/admin/partners")).toBeNull();
    expect(pageviewProps("/administrator-guide")).toEqual({});
    expect(pageviewProps("/w/rw_abc123/products")).toEqual({ app: true });
    expect(pageviewProps("/pricing")).toEqual({});
  });
});

describe("analytics in the browser (posthog mocked)", () => {
  it("registers host, drops scanner errors, marks the session as a bot, reloads once on a chunk error", async () => {
    vi.resetModules();
    const listeners: Record<string, (e: unknown) => void> = {};
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { search: "", pathname: "/pricing", host: "rocco.works", href: "https://rocco.works/pricing" }, addEventListener: (t: string, f: (e: unknown) => void) => { listeners[t] = f; } });
    vi.stubGlobal("location", { reload });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("sessionStorage", storage);
    let cfg: { before_send: (e: unknown) => unknown } | undefined;
    const ph = { init: vi.fn((_k: string, c: typeof cfg) => { cfg = c; }), register: vi.fn(), capture: vi.fn(), stopSessionRecording: vi.fn(), startSessionRecording: vi.fn(), opt_out_capturing: vi.fn(), opt_in_capturing: vi.fn(), identify: vi.fn() };
    vi.doMock("posthog-js", () => ({ default: ph }));
    const a = await import("./analytics");
    a.configureAnalytics("phc_test");
    a.trackPage("/admin");
    expect(ph.init).not.toHaveBeenCalled(); // /admin: nothing at all
    a.trackPage("/w/rw_abc123/x");
    expect(ph.register).toHaveBeenCalledWith({ host: "rocco.works" });
    expect(ph.capture).toHaveBeenLastCalledWith("$pageview", expect.objectContaining({ app: true, $pathname: "/w/[team]/x" }));

    const ex = { event: "$exception", properties: { $exception_list: [{ value: "Object Not Found Matching Id:1, MethodName:update, ParamCount:4" }] } };
    expect(cfg!.before_send(ex)).toBeNull();
    expect(ph.register).toHaveBeenCalledWith({ $bot_suspected: true, is_bot: true });
    expect(cfg!.before_send({ event: "$exception", properties: { $exception_list: [{ value: "Can't find variable: EmptyRanges" }] } })).toBeNull();
    const real = { event: "$exception", properties: { $exception_list: [{ value: "TypeError: boom" }] } };
    expect(cfg!.before_send(real)).toBe(real);

    a.identifyTeam("ws-1", { paid: true, plan: "reseller", accounts: undefined });
    expect(ph.register).toHaveBeenCalledWith({ plan: "reseller" });
    expect(ph.identify).toHaveBeenCalledWith("ws-1", { paid: true, plan: "reseller" });

    // ChunkLoadError arrives as a rejected import(): reload once, never twice.
    listeners.unhandledrejection({ reason: { name: "ChunkLoadError", message: "Loading chunk 9 failed." } });
    listeners.unhandledrejection({ reason: { name: "ChunkLoadError", message: "Loading chunk 9 failed." } });
    expect(reload).toHaveBeenCalledTimes(1);
    vi.doUnmock("posthog-js");
    vi.unstubAllGlobals();
  });
});
