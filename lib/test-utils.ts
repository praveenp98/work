import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

export function loadFixture(name: string): unknown[][] {
  const text = fs.readFileSync(path.join(__dirname, "..", "fixtures", name), "utf8");
  return Papa.parse<unknown[]>(text, { skipEmptyLines: true }).data;
}

/** Give a workspace a running 3-day trial (no free plan: most flows need access). */
export async function grantTrial(store: import("./store/types").Store, wsId: string, days = 3) {
  const ws = await store.getWorkspaceById(wsId);
  if (!ws) throw new Error("no workspace");
  ws.trialEndsAt = new Date(Date.now() + days * 86_400_000).toISOString();
  await store.saveWorkspace(ws);
  return ws;
}
/** The workspace a phone (or Slack user) is linked to. */
export async function wsOfPhone(store: import("./store/types").Store, phone: string) {
  const p = await store.getPhone(phone);
  return p ? store.getWorkspaceById(p.workspaceId) : null;
}

/**
 * Run Amazon work in tests as if a person approved it, for an organisation that owns these accounts
 * (the gateway in lib/amazon/gateway.ts refuses live writes without an approval and for accounts the team doesn't own).
 */
export async function approved<T>(accountIds: string[], fn: () => Promise<T>, o: { wsId?: string; store?: import("./store/types").Store } = {}): Promise<T> {
  const { withAmazon } = await import("./amazon/guard");
  const { MemoryStore } = await import("./store/memory");
  const store = o.store ?? new MemoryStore();
  return withAmazon(store, { id: o.wsId ?? "ws-test", amazon: { accounts: accountIds.map((id) => ({ id, name: id, country: "US", connectedAt: "2026-01-01" })) } }, { by: "person", who: "Test" }, fn);
}
