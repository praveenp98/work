import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as ingest } from "@/app/api/log/ingest/route";
import { POST as putback } from "@/app/api/w/log/route";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import { createWorkspace } from "./workspace";
import { grantTrial } from "./test-utils";
import type { Workspace } from "./store/types";

vi.mock("./action-agent", async (orig) => ({ ...(await orig<typeof import("./action-agent")>()), checkPlan: vi.fn(async () => null) }));
vi.mock("./datadoe", async (orig) => ({ ...(await orig<typeof import("./datadoe")>()), datadoeOn: () => true }));

let store: MemoryStore, ws: Workspace, token: string;
const A = "11111111-1111-1111-1111-111111111111";
beforeEach(async () => {
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: A, name: "Main", country: "US", connectedAt: "2026-01-01" }] };
  await store.saveWorkspace(ws);
});
const post = (body: unknown, auth = token) => ingest(new Request("https://x/api/log/ingest", { method: "POST", headers: { authorization: `Bearer ${auth}` }, body: typeof body === "string" ? body : JSON.stringify(body) }));

describe("Claude Code hook ingest", () => {
  it("needs a valid link", async () => expect((await post({ tool: "mcp__amazon_ads__update_campaigns" }, "nope")).status).toBe(401));
  it("logs Amazon tool changes, skips other tools, read-only calls and Rocco's own", async () => {
    const r = await post({ tool: "mcp__amazon_ads__update_campaigns", input: { campaign_id: "123", budget: "50", note: "me@x.com" } });
    expect((await r.json()).ok).toBe(true);
    expect((await (await post({ tool: "mcp__github__create_issue" })).json()).skipped).toBe("not an Amazon tool");
    expect((await (await post({ tool: "mcp__amazon_ads__list_campaigns" })).json()).skipped).toBe("read-only tool");
    expect((await (await post({ tool: "mcp__rocco__make_changes" })).json()).skipped).toMatch(/Rocco/);
    const e = await store.listLogEntries(ws.id);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ source: "reported", area: "campaign", tool: "amazon ads (Claude Code)", raw: { via: "claude_code_hook" } });
    expect(e[0].entity).toContain("campaign_id");
    expect(e[0].entity).not.toContain("me@x.com");
  });
  it("refuses big bodies and junk", async () => {
    expect((await post("x".repeat(9000))).status).toBe(413);
    expect((await post("{not json")).status).toBe(400);
  });
});

describe("Put it back", () => {
  it("is paid, then saves a normal Actions plan without writing", async () => {
    await store.saveLogEntries([{ id: "h1", workspaceId: ws.id, accountId: A, at: new Date(Date.now() - 3_600_000).toISOString(), area: "budget", entity: "Auto", campaign: "Auto", entityId: "9", from: "20", to: "50", source: "amazon_history", raw: { entityType: "CAMPAIGN" } }]);
    const req = () => putback(new Request("https://x/api/w/log", { method: "POST", body: JSON.stringify({ t: token, op: "putback", id: "h1" }) }));
    expect((await req()).status).toBe(402);
    await grantTrial(store, ws.id);
    const r = await req();
    const j = await r.json();
    if (r.status !== 200) throw new Error(JSON.stringify(j));
    expect(j.plan).toMatchObject({ type: "AMAZON_ADS_CAMPAIGNS_UPDATE", status: "planned", account: A });
    expect((await store.getWorkspaceById(ws.id))!.amazon!.actionPlans).toHaveLength(1);
    expect(await store.listWrites(ws.id)).toHaveLength(0);
  });
});
