import { beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "./server";
import { launchPlanText } from "./launchTools";
import { setStoreForTests } from "../store";
import { MemoryStore } from "../store/memory";
import { createWorkspace } from "../workspace";
import type { Workspace } from "../store/types";

let store: MemoryStore, ws: Workspace, token: string;
beforeEach(async () => {
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
});

describe("launch_plan through the Rocco connector", () => {
  it("is listed as read only and returns the plan, the checklist and the kit link", async () => {
    const server = buildServer({ store, ws, token });
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    const tool = (await client.listTools()).tools.find((t) => t.name === "launch_plan");
    expect(tool?.annotations?.readOnlyHint).toBe(true);
    const r = (await client.callTool({ name: "launch_plan", arguments: { product: "bamboo cutting board", market: "US", launchDate: "2027-03-01", price: 39, category: "kitchen", hasBrandRegistry: true, listingText: "Cures arthritis" } })) as { content: { text: string }[] };
    const t = r.content.map((c) => c.text).join("\n");
    expect(t).toContain("Launch plan for bamboo cutting board (2027-03-01");
    expect(t).toContain("Launch campaign 1: automatic");
    expect(t).toContain("Vine");
    expect(t).toMatch(/✗ fix first · Listing text/);
    expect(t).toContain(`/w/${token}/launch-kit?new=1`);
    expect(t).toContain("Nothing was changed in Amazon.");
  });

  it("text: without Brand Registry it says to apply for it", () => {
    const t = launchPlanText({ launchDate: "2027-03-01" }, "https://x/kit", new Date("2026-12-21T00:00:00Z"));
    expect(t).toContain("Apply for Brand Registry");
    expect(t).not.toContain("Enroll in Amazon Vine");
  });
});
