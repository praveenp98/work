import { describe, expect, it } from "vitest";
import { jobsForMode, modeOf, suggestMode, MODE_DEFAULTS } from "./modes";
import { POST } from "../app/api/w/mode/route";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import { createWorkspace } from "./workspace";
import type { JobKind } from "./jobs";

const J = (kind: JobKind) => ({ kind, id: kind });

describe("modes", () => {
  it("account override beats the team's mode, which beats the plan", () => {
    expect(modeOf({})).toBe("brand");
    expect(modeOf({ tier: "reseller" })).toBe("reseller");
    expect(modeOf({ tier: "agency" })).toBe("agency");
    expect(modeOf({ tier: "agency", accountMode: "brand" })).toBe("brand");
    expect(modeOf({ accountMode: "agency" }, { mode: "vendor" })).toBe("vendor");
    expect(modeOf({ accountMode: "agency" }, { accountType: "VENDOR" })).toBe("vendor");
  });
  it("hints: vendor connection, several accounts, no ads on others' brands", () => {
    expect(suggestMode({ accounts: [{ accountType: "VENDOR" }] })?.mode).toBe("vendor");
    expect(suggestMode({ accounts: [{}, {}, {}] })?.mode).toBe("agency");
    expect(suggestMode({ accounts: [{ ads: false }], brandOwnedShare: 0.2 })?.mode).toBe("reseller");
    expect(suggestMode({ accounts: [{ ads: true }], brandOwnedShare: 0.9 })).toBeNull();
  });
  it("orders today's jobs by mode and tucks the rest under More", () => {
    const jobs = [J("negatives"), J("new_campaign"), J("buybox"), J("restock")];
    const r = jobsForMode(jobs, "reseller");
    expect(r.shown.map((j) => j.kind)).toEqual(["buybox", "restock", "negatives"]);
    expect(r.hidden.map((j) => j.kind)).toEqual(["new_campaign"]);
    const v = jobsForMode(jobs, "vendor");
    expect(v.hidden.map((j) => j.kind).sort()).toEqual(["buybox", "restock"]);
    expect(jobsForMode(jobs, "brand").shown[0].kind).toBe("restock");
  });
  it("every mode has a first screen, a hint and default jobs", () => {
    for (const m of Object.values(MODE_DEFAULTS)) { expect(m.focus).toBeTruthy(); expect(m.hint).toBeTruthy(); expect(m.lead.length).toBeGreaterThan(0); }
  });
});

describe("the one onboarding question (API)", () => {
  const post = (body: unknown) => POST(new Request("https://rocco.works/api/w/mode", { method: "POST", body: JSON.stringify(body) }));
  it("sets the team's mode and one account's override, logged", async () => {
    const store = new MemoryStore(); setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    ws.amazon = { accounts: [{ id: "a1", name: "Client A", country: "US", connectedAt: "2026-01-01" }] };
    await store.saveWorkspace(ws);
    expect((await post({ t: token, accountMode: "agency" })).status).toBe(200);
    expect((await post({ t: token, accountMode: "vendor", accountId: "a1" })).status).toBe(200);
    const w = (await store.getWorkspaceById(ws.id))!;
    expect(w.accountMode).toBe("agency");
    expect(w.accountModeSetAt).toBeTruthy();
    expect(w.amazon!.accounts[0].mode).toBe("vendor");
    expect(w.controlLog?.map((c) => c.what)).toEqual(["set the team to agency mode", "set Client A to vendor mode"]);
    expect((await post({ t: token, accountMode: null, accountId: "a1" })).status).toBe(200);
    expect((await store.getWorkspaceById(ws.id))!.amazon!.accounts[0].mode).toBeUndefined();
  });
  it("refuses unknown modes and another team's account", async () => {
    const store = new MemoryStore(); setStoreForTests(store);
    const { token } = await createWorkspace(store);
    expect((await post({ t: token, accountMode: "wholesaler" })).status).toBe(400);
    expect((await post({ t: token, accountMode: "brand", accountId: "not-mine" })).status).toBe(404);
  });
  it("a signed-in-only team refuses the bare link", async () => {
    const store = new MemoryStore(); setStoreForTests(store);
    const { ws, token } = await createWorkspace(store);
    ws.signInRequired = true; await store.saveWorkspace(ws);
    expect((await post({ t: token, accountMode: "brand" })).status).toBe(403);
  });
});
