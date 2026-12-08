import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteDoeAccount, doeAccountShared } from "./datadoe";

afterEach(() => vi.unstubAllGlobals());

describe("deleteDoeAccount (DataDoe DELETE on disconnect)", () => {
  it("never deletes an account another Rocco team still uses", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect(await deleteDoeAccount("a1", true)).toBe("kept");
    expect(f).not.toHaveBeenCalled();
  });
  it("sends DELETE with no JSON body and treats an empty 200 as done", async () => {
    const f = vi.fn().mockResolvedValue(new Response("", { status: 200 })); vi.stubGlobal("fetch", f);
    expect(await deleteDoeAccount("a1", false)).toBe("deleted");
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toMatch(/\/util\/sellers-and-vendors\/a1$/);
    expect(init.method).toBe("DELETE");
    expect(init.headers["content-type"]).toBeUndefined();
  });
  it("reports a failure so it can be deleted by hand", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 500 })));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await deleteDoeAccount("a1", false)).toBe("failed");
  });
  it("finds the same account on another team only", async () => {
    const store = { listAmazonWorkspaces: async () => [{ id: "w1", amazon: { accounts: [{ id: "a1" }] } }, { id: "w2", amazon: { accounts: [{ id: "a2" }] } }] };
    expect(await doeAccountShared(store, "a1", "w1")).toBe(false);
    expect(await doeAccountShared(store, "a2", "w1")).toBe(true);
  });
});
