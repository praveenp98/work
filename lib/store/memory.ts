import { randomUUID } from "node:crypto";
import { changedKeys, mergeOnto, numbersOnly, Snapshots, type Data } from "./merge";
import type { Action, AmazonStop, LogEntry, Phone, Run, Snapshot, Store, WriteLog, Workspace } from "./types";

/** In-process store for dev and tests. Not durable across server instances. */
export class MemoryStore implements Store {
  readonly persistent = false;
  private ws = new Map<string, Workspace>(); // tokenHash → ws
  private snaps: Snapshot[] = [];
  private runs: Run[] = [];
  private actions: Action[] = [];
  private phones = new Map<string, Phone>();
  private stops: AmazonStop[] = [];
  private writes: WriteLog[] = [];
  private logs = new Map<string, LogEntry>();
  private snapsWs = new Snapshots();
  private out = (w: Workspace) => this.snapsWs.remember(structuredClone(w));

  async createWorkspace(tokenHash: string) {
    const w: Workspace = { id: randomUUID(), createdAt: new Date().toISOString(), licensed: false, brands: {} };
    this.ws.set(tokenHash, w);
    return this.out(w);
  }
  async getWorkspace(tokenHash: string) {
    const w = this.ws.get(tokenHash);
    return w ? this.out(w) : null;
  }
  async saveWorkspace(w: Workspace) {
    // Same rule as Supabase: only the fields this caller changed land on the latest record.
    const before = this.snapsWs.before(w);
    for (const [h, v] of this.ws) if (v.id === w.id) {
      const keys = before ? changedKeys(before, w as unknown as Data) : Object.keys(w);
      this.ws.set(h, structuredClone(mergeOnto(v as unknown as Data, w as unknown as Data, keys)) as unknown as Workspace);
    }
    this.snapsWs.remember(w);
  }
  async getWorkspaceById(id: string) {
    for (const w of this.ws.values()) if (w.id === id) return this.out(w);
    return null;
  }
  async findWorkspaceByLinkCode(code: string) {
    for (const w of this.ws.values()) if (w.linkCode && w.linkCode === code.toUpperCase()) return this.out(w);
    return null;
  }
  async findWorkspacesByOwner(email: string) {
    const e = email.toLowerCase();
    return [...this.ws.values()].filter((w) => w.ownerEmail?.toLowerCase() === e).reverse().map((w) => this.out(w));
  }
  async findWorkspacesByMember(email: string) {
    const e = email.toLowerCase();
    return [...this.ws.values()].filter((w) => w.members?.some((m) => m.email === e)).reverse().map((w) => this.out(w));
  }
  async rotateToken(id: string, newTokenHash: string) {
    for (const [h, v] of this.ws) if (v.id === id) { this.ws.delete(h); this.ws.set(newTokenHash, v); return; }
  }
  async getPhone(phone: string) { const p = this.phones.get(phone); return p ? structuredClone(p) : null; }
  async savePhone(p: Phone) { this.phones.set(p.phone, structuredClone(p)); }
  async listOwnedWorkspaces(limit = 500) {
    return [...this.ws.values()].filter((w) => w.ownerEmail).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit).map((w) => this.out(w));
  }
  async listAmazonWorkspaces() {
    return [...this.ws.values()].filter((w) => w.amazon?.accounts?.length).map((w) => this.out(w));
  }
  async listPhones(o: { workspaceId?: string; optedIn?: boolean } = {}) {
    return [...this.phones.values()].filter((p) => (!o.workspaceId || p.workspaceId === o.workspaceId) && (!o.optedIn || !p.optedOut)).map((p) => structuredClone(p));
  }
  async addSnapshot(s: Snapshot) { this.snaps.push(structuredClone(s)); }
  async listSnapshots(id: string, o: { brand?: string; kind?: string; limit?: number } = {}) {
    return this.snaps.filter((s) => s.workspaceId === id && (!o.brand || s.brand === o.brand) && (!o.kind || s.kind === o.kind))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, o.limit ?? 50).map((s) => structuredClone(s));
  }
  async peerStats(kind: string, exclude: string) {
    const since = Date.now() - 60 * 86400000;
    const latest = new Map<string, Snapshot>();
    for (const s of this.snaps) {
      if (s.kind !== kind || s.workspaceId === exclude || new Date(s.createdAt).getTime() < since) continue;
      const k = s.workspaceId + "\u0001" + s.brand;
      const prev = latest.get(k);
      if (!prev || prev.createdAt < s.createdAt) latest.set(k, s);
    }
    return [...latest.values()].map((s) => numbersOnly(s.stats));
  }
  async addRun(r: Run) { this.runs.push(structuredClone(r)); }
  async getRun(id: string, runId?: string, brand?: string) {
    const list = this.runs.filter((r) => r.workspaceId === id && (!runId || r.id === runId) && (!brand || r.brand === brand))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list[0] ? structuredClone(list[0]) : null;
  }
  async listRuns(id: string, o: { limit?: number } = {}) {
    return this.runs.filter((r) => r.workspaceId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, o.limit ?? 20).map((r) => structuredClone(r));
  }
  async addActions(a: Action[]) { this.actions.push(...a.map((x) => structuredClone(x))); }
  async listActions(id: string, o: { brand?: string; status?: Action["status"][]; limit?: number } = {}) {
    return this.actions.filter((a) => a.workspaceId === id && (!o.brand || a.brand === o.brand) && (!o.status || o.status.includes(a.status)))
      .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt)).slice(0, o.limit ?? 200).map((a) => structuredClone(a));
  }
  async saveAction(a: Action) {
    const i = this.actions.findIndex((x) => x.id === a.id);
    if (i >= 0) this.actions[i] = structuredClone(a);
  }
  async listStops() { return [...this.stops].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((x) => structuredClone(x)); }
  async saveStop(st: AmazonStop) {
    const i = this.stops.findIndex((x) => x.id === st.id);
    if (i >= 0) this.stops[i] = structuredClone(st); else this.stops.push(structuredClone(st));
  }
  async addWrite(w: WriteLog) { this.writes.push(structuredClone(w)); }
  async listWrites(id: string, o: { accountId?: string; since?: string; limit?: number } = {}) {
    return this.writes.filter((w) => w.workspaceId === id && (!o.accountId || w.accountId === o.accountId) && (!o.since || w.at >= o.since))
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, o.limit ?? 500).map((w) => structuredClone(w));
  }
  async saveLogEntries(entries: LogEntry[], mode: "ignore" | "merge" = "ignore") {
    for (const e of entries) { const old = this.logs.get(e.id); if (old && mode === "ignore") continue; this.logs.set(e.id, structuredClone(old ? { ...old, ...e } : e)); }
  }
  async listLogEntries(id: string, o: { accountId?: string; since?: string; until?: string; limit?: number } = {}) {
    return [...this.logs.values()].filter((e) => e.workspaceId === id && (!o.accountId || e.accountId === o.accountId) && (!o.since || e.at >= o.since) && (!o.until || e.at <= o.until))
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, o.limit ?? 2000).map((e) => structuredClone(e));
  }
}
