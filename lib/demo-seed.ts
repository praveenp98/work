import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { MemoryStore } from "./store/memory";
import type { Store } from "./store/types";
import { createWorkspace, runAnalysis, setBrandSettings } from "./workspace";

/**
 * Made-up demo workspace for filming (docs/demo-scripts/README.md). Brand "Oakline Kitchen" (invented; the fixtures
 * sell a bamboo cutting board). Built only on the in-memory store, never on Supabase or a real Amazon account:
 * reports mode, so approving shows the exact steps and nothing calls DataDoe.
 */
export const DEMO_BRAND = "Oakline Kitchen";
const REPORTS = ["sp-search-term-report.csv", "sp-campaign-report.csv", "sp-placement-report.csv", "business-report.csv", "restock-inventory.csv", "sp-bulk-export.csv"];

/** Only when the dev server runs on the in-memory store with ROCCO_DEMO=1 (scripts/demo.sh). */
export function demoAllowed(store: Store | null, env: NodeJS.ProcessEnv = process.env): store is MemoryStore {
  return env.ROCCO_DEMO === "1" && env.NODE_ENV !== "production" && store instanceof MemoryStore;
}

const table = (name: string): unknown[][] => Papa.parse<unknown[]>(fs.readFileSync(path.join(process.cwd(), "fixtures", name), "utf8"), { skipEmptyLines: true }).data;

export async function seedDemo(store: MemoryStore, now = new Date()) {
  const { token, ws } = await createWorkspace(store);
  Object.assign(ws, {
    licensed: true, tier: "full", plan: "annual", mode: "reports", hiredAt: now.toISOString(),
    paidUntil: new Date(now.getTime() + 365 * 86_400_000).toISOString(), accountModeSetAt: now.toISOString(),
  });
  await store.saveWorkspace(ws);
  await setBrandSettings(store, ws, DEMO_BRAND, { targetAcos: 0.3 });
  const loaded: string[] = [];
  for (const r of REPORTS) {
    try { await runAnalysis(store, ws, DEMO_BRAND, table(r)); loaded.push(r); } catch { /* a report the parser skips stays out of the demo */ }
  }
  return { token, loaded };
}
