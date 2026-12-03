import { afterEach, describe, expect, it, vi } from "vitest";
import { hostOf, identifyServer, planOf } from "./track-server";

describe("event props: plan and host (Dec 3 item 25)", () => {
  it("plan is hire | reseller, unknown before payment", () => {
    expect(planOf({ tier: "reseller" })).toBe("reseller");
    expect(planOf({ tier: "full" })).toBe("hire");
    expect(planOf({ licensed: true })).toBe("hire");
    expect(planOf({ licensed: false })).toBeUndefined();
    expect(planOf(null)).toBeUndefined();
  });
  it("host comes from the request (forwarded host first)", () => {
    expect(hostOf(new Request("https://rocco.works/api/x"))).toBe("rocco.works");
    expect(hostOf(new Request("https://x.vercel.app/a", { headers: { "x-forwarded-host": "Rocco.works, edge" } }))).toBe("rocco.works");
    expect(hostOf(new Headers({ host: "preview.example" }))).toBe("preview.example");
    expect(hostOf(null)).toBeUndefined();
  });
});

describe("server-side identify", () => {
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.POSTHOG_KEY; });
  it("joins the browser's anonymous id from the posthog cookie to the team id", () => {
    process.env.POSTHOG_KEY = "phc_test";
    const f = vi.fn(() => Promise.resolve(new Response("{}")));
    vi.stubGlobal("fetch", f);
    const ph = encodeURIComponent(JSON.stringify({ distinct_id: "anon-123", $sesid: [] }));
    identifyServer(`a=1; ph_phc_test_posthog=${ph}; rocco_team=x`, "ws-9");
    const body = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body).toMatchObject({ event: "$identify", distinct_id: "ws-9", properties: { $anon_distinct_id: "anon-123" } });
  });
  it("does nothing without a cookie, or when already the same id", () => {
    process.env.POSTHOG_KEY = "phc_test";
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    identifyServer(null, "ws-9");
    identifyServer(`ph_phc_test_posthog=${encodeURIComponent(JSON.stringify({ distinct_id: "ws-9" }))}`, "ws-9");
    expect(f).not.toHaveBeenCalled();
  });
});
