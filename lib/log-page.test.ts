import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LogTimeline } from "@/components/logs/LogTimeline";
import { setStoreForTests } from "./store";
import { MemoryStore } from "./store/memory";
import { createWorkspace } from "./workspace";
import type { Workspace } from "./store/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }), notFound: () => { throw new Error("404"); } }));
vi.mock("@/app/logs.css", () => ({}));

let store: MemoryStore, ws: Workspace, token: string;
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
beforeEach(async () => {
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.amazon = { accounts: [{ id: A, name: "Main", country: "US", connectedAt: "2026-01-01" }, { id: B, name: "Client UK", country: "UK", connectedAt: "2026-01-01" }] };
  await store.saveWorkspace(ws);
  await store.saveLogEntries([
    { id: "h1", workspaceId: ws.id, accountId: B, at: ago(5), area: "budget", entity: "UK Auto", campaign: "UK Auto", entityId: "9", from: "20", to: "50", source: "amazon_history", raw: { entityType: "CAMPAIGN" } },
    { id: "r1", workspaceId: ws.id, accountId: A, at: ago(3), area: "listing", entity: "SKU1 title", entityId: "SKU1", to: "New title", source: "reported", tool: "Seller Central", raw: { field: "title" } },
  ]);
});
const html = async (sp: Record<string, string> = {}) => renderToStaticMarkup((await LogTimeline({ store, ws, token, sp })) as ReactElement);

describe("change log timeline (server-rendered)", () => {
  it("shows the agency rollup, alerts, rows and downloads; no Put it back on the free look", async () => {
    const h = await html();
    expect(h).toContain("All accounts, last 7 days");
    expect(h).toContain("Look at these (2)");
    expect(h).toContain("UK Auto");
    expect(h).toContain("Seller Central (reported)");
    expect(h).toContain(`/w/${token}/log.csv`);
    expect(h).not.toContain("Put it back");
  });
  it("filters from the URL and groups", async () => {
    const h = await html({ src: "outside", group: "account" });
    expect(h).toContain("1 of 2 changes match");
    expect(h).not.toContain("SKU1 title");
    expect(h).toContain(`log.json?src=outside&amp;group=account`);
  });
  it("renders without Amazon connected", async () => {
    ws.amazon = { accounts: [] };
    expect(await html()).toContain("Connect your Amazon");
  });
});

describe("client report and setup pages", () => {
  it("report: paid only, then one month for one account", async () => {
    const { default: Report } = await import("@/app/w/[token]/log/report/page");
    const render = async () => renderToStaticMarkup((await Report({ params: Promise.resolve({ token }), searchParams: Promise.resolve({ account: B, month: new Date().toISOString().slice(0, 7) }) })) as ReactElement);
    expect(await render()).toContain("Part of every paid plan");
    const { grantTrial } = await import("./test-utils");
    await grantTrial(store, ws.id);
    const h = await render();
    expect(h).toContain("Client UK: changes in");
    expect(h).toContain("UK Auto");
    expect(h).toContain("Outside Rocco");
  });
  it("setup page has the instructions and the hook", async () => {
    const { default: Setup } = await import("@/app/logs/setup/page");
    const h = renderToStaticMarkup(Setup() as ReactElement);
    expect(h).toContain("log_change");
    expect(h).toContain("rocco-log-hook.mjs");
    expect(h).toContain("PostToolUse");
  });
});

describe("the whole change log page", () => {
  it("keeps Rocco's changes, what can't be undone and Before Rocco, with the new timeline on top", async () => {
    const { default: Log } = await import("@/app/w/[token]/log/page");
    const { prerender } = await import("react-dom/static");
    const { prelude } = await prerender((await Log({ params: Promise.resolve({ token }), searchParams: Promise.resolve({}) })) as ReactElement);
    const h = await new Response(prelude).text();
    expect(h.indexOf("Every change, every tool")).toBeGreaterThan(-1);
    expect(h.indexOf("Every change, every tool")).toBeLessThan(h.indexOf("Rocco&#x27;s changes in detail"));
    expect(h).toContain("What can&#x27;t be undone");
    expect(h).toContain("Before Rocco");
    expect(h).toContain("/api/w/log-export?t=");
  });
});
