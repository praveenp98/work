import { describe, expect, it } from "vitest";
import { demoAllowed, DEMO_BRAND, seedDemo } from "./demo-seed";
import { MemoryStore } from "./store/memory";
import type { Store } from "./store/types";

describe("made-up demo workspace", () => {
  it("only runs on the in-memory store, outside production, with ROCCO_DEMO=1", () => {
    const mem = new MemoryStore();
    expect(demoAllowed(mem, { ROCCO_DEMO: "1", NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe(true);
    expect(demoAllowed(mem, { NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe(false);
    expect(demoAllowed(mem, { ROCCO_DEMO: "1", NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe(false);
    expect(demoAllowed({} as Store, { ROCCO_DEMO: "1", NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe(false);
    expect(demoAllowed(null, { ROCCO_DEMO: "1", NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe(false);
  });
  it("seeds a paid, reports-mode workspace for the made-up brand with every sample report", async () => {
    const store = new MemoryStore();
    const { token, loaded } = await seedDemo(store);
    expect(loaded).toHaveLength(6);
    const { loadWorkspace } = await import("./workspace");
    const ws = await loadWorkspace(store, token);
    expect(ws).toMatchObject({ licensed: true, tier: "full", mode: "reports" });
    expect(ws?.brands[DEMO_BRAND]?.targetAcos).toBe(0.3);
    expect(ws?.amazon?.accounts?.length ?? 0).toBe(0); // no Amazon account: nothing can reach DataDoe
  });
});
