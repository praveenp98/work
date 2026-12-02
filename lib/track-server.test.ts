import { afterEach, describe, expect, it, vi } from "vitest";
import { identifyServer } from "./track-server";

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
