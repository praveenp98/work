import { changedKeys, mergeOnto, numbersOnly, Snapshots, type Data } from "./merge";
import type { Action, AmazonStop, LogEntry, Phone, Run, Snapshot, Store, WriteLog, Workspace } from "./types";

/**
 * Supabase (PostgREST) store. Server-only: uses the service role key.
 * Schema: supabase/migrations/001_rocco_memory.sql. Rows keep their payload in a `data` jsonb column.
 */
export class SupabaseStore implements Store {
  readonly persistent = true;
  private snaps = new Snapshots();
  /** Every workspace handed out is remembered as loaded, so saves send only what changed (lib/store/merge.ts). */
  private ws = (r: { id: string; data: Omit<Workspace, "id"> }): Workspace => this.snaps.remember({ id: r.id, ...r.data } as Workspace);
  private url: string;
  constructor(url: string, private key: string) {
    // accept "https://x.supabase.co", with trailing slash or "/rest/v1"
    this.url = url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  }

  /** New-style keys (sb_secret_…) go only in `apikey`; legacy JWT keys also go in Authorization. */
  private authHeaders(): Record<string, string> {
    return this.key.startsWith("sb_") ? { apikey: this.key } : { apikey: this.key, Authorization: `Bearer ${this.key}` };
  }

  private async q<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.url}/rest/v1/${path}`, {
      ...init,
      headers: { ...this.authHeaders(), "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Rocco memory error (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  /** Diagnostics for /api/health: which tables answer. */
  async checkTables(tables: string[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    for (const t of tables) {
      const res = await fetch(`${this.url}/rest/v1/${t}?select=*&limit=1`, { headers: this.authHeaders(), cache: "no-store" }).catch(() => null);
      out[t] = !res ? "unreachable" : res.ok ? "ok" : res.status === 401 || res.status === 403 ? `key rejected (${res.status})` : res.status === 404 ? "missing: run supabase/setup.sql" : `error ${res.status}`;
    }
    return out;
  }

  async createWorkspace(tokenHash: string) {
    const data = { createdAt: new Date().toISOString(), licensed: false, brands: {} };
    const [row] = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>("workspaces", { method: "POST", body: JSON.stringify({ token_hash: tokenHash, data }) });
    return this.ws(row);
  }
  async getWorkspace(tokenHash: string) {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?token_hash=eq.${encodeURIComponent(tokenHash)}&select=id,data&limit=1`);
    return rows[0] ? this.ws(rows[0]) : null;
  }
  async saveWorkspace(w: Workspace) {
    const { id, ...mine } = w as unknown as Data & { id: string };
    const before = this.snaps.before(w);
    const keys = before ? changedKeys(before, mine) : Object.keys(mine).filter((k) => k !== "_v");
    if (!keys.length) return;
    // Compare-and-swap on the version: only this request's fields, on top of the latest record. Retry if beaten.
    for (let i = 0; i < 6; i++) {
      const rows = await this.q<{ data: Data }[]>(`workspaces?id=eq.${encodeURIComponent(id)}&select=data&limit=1`);
      if (!rows[0]) return;
      const latest = rows[0].data ?? {};
      const v = typeof latest._v === "number" ? latest._v : null;
      const next = { ...mergeOnto(latest, mine, keys), _v: (v ?? 0) + 1 };
      let done: unknown[] | null;
      try {
        done = await this.q<unknown[]>(`workspaces?id=eq.${encodeURIComponent(id)}&data->>_v=${v === null ? "is.null" : `eq.${v}`}`, { method: "PATCH", body: JSON.stringify({ data: next }) });
      } catch (e) {
        // Safety net: if the database ever rejects the version filter, still save only this request's fields.
        console.warn("[store] versioned save failed, saving fields directly", e instanceof Error ? e.message.slice(0, 120) : e);
        await this.q(`workspaces?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ data: next }), headers: { Prefer: "return=minimal" } });
        done = [next];
      }
      if (Array.isArray(done) && done.length) {
        (w as unknown as Data)._v = next._v;
        this.snaps.remember(w); // a second save of the same object only sends what changed after this one
        return;
      }
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
    }
    throw new Error("Rocco memory busy: try again");
  }

  async getWorkspaceById(id: string) {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?id=eq.${encodeURIComponent(id)}&select=id,data&limit=1`);
    return rows[0] ? this.ws(rows[0]) : null;
  }
  async findWorkspaceByLinkCode(code: string) {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?data->>linkCode=eq.${encodeURIComponent(code.toUpperCase())}&select=id,data&limit=1`);
    return rows[0] ? this.ws(rows[0]) : null;
  }
  async findWorkspacesByOwner(email: string) {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?data->>ownerEmail=eq.${encodeURIComponent(email.toLowerCase())}&select=id,data&order=created_at.desc&limit=10`);
    return rows.map((r) => this.ws(r));
  }
  async findWorkspacesByMember(email: string) {
    const f = encodeURIComponent(JSON.stringify([{ email: email.toLowerCase() }]));
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?data->members=cs.${f}&select=id,data&order=created_at.desc&limit=10`);
    return rows.map((r) => this.ws(r));
  }
  async rotateToken(id: string, newTokenHash: string) {
    await this.q(`workspaces?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ token_hash: newTokenHash }), headers: { Prefer: "return=minimal" } });
  }
  async getPhone(phone: string) {
    const rows = await this.q<{ data: Phone }[]>(`phones?phone=eq.${encodeURIComponent(phone)}&select=data&limit=1`);
    return rows[0]?.data ?? null;
  }
  async savePhone(p: Phone) {
    await this.q("phones", { method: "POST", body: JSON.stringify({ phone: p.phone, workspace_id: p.workspaceId, opted_out: p.optedOut, data: p }), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
  }
  async listOwnedWorkspaces(limit = 500) {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?data->>ownerEmail=not.is.null&select=id,data&order=created_at.desc&limit=${Math.min(2000, limit)}`);
    return rows.map((r) => this.ws(r));
  }
  async listAmazonWorkspaces() {
    const rows = await this.q<{ id: string; data: Omit<Workspace, "id"> }[]>(`workspaces?data->amazon=not.is.null&select=id,data&limit=2000`);
    return rows.map((r) => this.ws(r)).filter((w) => w.amazon?.accounts?.length);
  }
  async listPhones(o: { workspaceId?: string; optedIn?: boolean } = {}) {
    const f = [o.workspaceId ? `workspace_id=eq.${o.workspaceId}` : "", o.optedIn ? "opted_out=eq.false" : ""].filter(Boolean).join("&");
    const rows = await this.q<{ data: Phone }[]>(`phones?${f}${f ? "&" : ""}select=data&limit=5000`);
    return rows.map((r) => r.data);
  }
  async addSnapshot(s: Snapshot) {
    await this.q("snapshots", { method: "POST", body: JSON.stringify({ id: s.id, workspace_id: s.workspaceId, brand: s.brand, kind: s.kind, created_at: s.createdAt, data: s }), headers: { Prefer: "return=minimal" } });
  }
  async listSnapshots(id: string, o: { brand?: string; kind?: string; limit?: number } = {}) {
    const f = [`workspace_id=eq.${id}`, o.brand ? `brand=eq.${encodeURIComponent(o.brand)}` : "", o.kind ? `kind=eq.${o.kind}` : ""].filter(Boolean).join("&");
    const rows = await this.q<{ data: Snapshot }[]>(`snapshots?${f}&select=data&order=created_at.desc&limit=${o.limit ?? 50}`);
    return rows.map((r) => r.data);
  }

  async peerStats(kind: string, exclude: string) {
    const since = new Date(Date.now() - 60 * 86400000).toISOString();
    const rows = await this.q<{ workspace_id: string; brand: string; data: Snapshot }[]>(`snapshots?kind=eq.${kind}&workspace_id=neq.${exclude}&created_at=gte.${since}&select=workspace_id,brand,data&order=created_at.desc&limit=2000`);
    const seen = new Set<string>();
    const out: Record<string, number | string>[] = [];
    for (const r of rows) { const k = r.workspace_id + "|" + r.brand; if (seen.has(k)) continue; seen.add(k); out.push(numbersOnly(r.data.stats)); }
    return out;
  }
  async addRun(r: Run) {
    await this.q("runs", { method: "POST", body: JSON.stringify({ id: r.id, workspace_id: r.workspaceId, brand: r.brand, kind: r.kind, created_at: r.createdAt, data: r }), headers: { Prefer: "return=minimal" } });
  }
  async getRun(id: string, runId?: string, brand?: string) {
    const f = [`workspace_id=eq.${id}`, runId ? `id=eq.${runId}` : "", brand ? `brand=eq.${encodeURIComponent(brand)}` : ""].filter(Boolean).join("&");
    const rows = await this.q<{ data: Run }[]>(`runs?${f}&select=data&order=created_at.desc&limit=1`);
    return rows[0]?.data ?? null;
  }
  async listRuns(id: string, o: { limit?: number } = {}) {
    const rows = await this.q<{ data: Run }[]>(`runs?workspace_id=eq.${id}&select=data&order=created_at.desc&limit=${o.limit ?? 20}`);
    return rows.map((r) => r.data);
  }

  async addActions(a: Action[]) {
    if (!a.length) return;
    await this.q("actions", { method: "POST", body: JSON.stringify(a.map((x) => ({ id: x.id, workspace_id: x.workspaceId, brand: x.brand, status: x.status, applied_at: x.appliedAt, follow_up_at: x.followUpAt, data: x }))), headers: { Prefer: "return=minimal" } });
  }
  async listActions(id: string, o: { brand?: string; status?: Action["status"][]; limit?: number } = {}) {
    const f = [`workspace_id=eq.${id}`, o.brand ? `brand=eq.${encodeURIComponent(o.brand)}` : "", o.status ? `status=in.(${o.status.join(",")})` : ""].filter(Boolean).join("&");
    const rows = await this.q<{ data: Action }[]>(`actions?${f}&select=data&order=applied_at.desc&limit=${o.limit ?? 200}`);
    return rows.map((r) => r.data);
  }
  async saveAction(a: Action) {
    await this.q(`actions?id=eq.${a.id}`, { method: "PATCH", body: JSON.stringify({ status: a.status, follow_up_at: a.followUpAt, data: a }), headers: { Prefer: "return=minimal" } });
  }

  async listStops() {
    const rows = await this.q<{ data: AmazonStop }[]>(`amazon_stops?select=data&order=created_at.desc&limit=500`);
    return rows.map((r) => r.data);
  }
  async saveStop(st: AmazonStop) {
    await this.q("amazon_stops?on_conflict=id", { method: "POST", body: JSON.stringify({ id: st.id, scope: st.scope, target: st.target, created_at: st.createdAt, lifted_at: st.liftedAt ?? null, data: st }), headers: { Prefer: "resolution=merge-duplicates,return=minimal" } });
  }
  async addWrite(w: WriteLog) {
    await this.q("amazon_writes", { method: "POST", body: JSON.stringify({ id: w.id, workspace_id: w.workspaceId, account_id: w.accountId, type: w.type, at: w.at, data: w }), headers: { Prefer: "return=minimal" } });
  }
  async listWrites(id: string, o: { accountId?: string; since?: string; limit?: number } = {}) {
    const f = [`workspace_id=eq.${id}`, o.accountId ? `account_id=eq.${encodeURIComponent(o.accountId)}` : "", o.since ? `at=gte.${encodeURIComponent(o.since)}` : ""].filter(Boolean).join("&");
    const rows = await this.q<{ data: WriteLog }[]>(`amazon_writes?${f}&select=data&order=at.desc&limit=${o.limit ?? 500}`);
    return rows.map((r) => r.data);
  }

  /** Rocco Logs (supabase/migrations/011_log_entries.sql): one row per change, the full entry also kept in `raw`. */
  async saveLogEntries(entries: LogEntry[], mode: "ignore" | "merge" = "ignore") {
    for (let i = 0; i < entries.length; i += 500) {
      const rows = entries.slice(i, i + 500).map(logRow);
      if (!rows.length) continue;
      await this.q("log_entries?on_conflict=id", { method: "POST", body: JSON.stringify(rows), headers: { Prefer: `resolution=${mode === "merge" ? "merge" : "ignore"}-duplicates,return=minimal` } });
    }
  }
  async listLogEntries(id: string, o: { accountId?: string; since?: string; until?: string; limit?: number } = {}) {
    const f = [`ws_id=eq.${id}`, o.accountId ? `account_id=eq.${encodeURIComponent(o.accountId)}` : "", o.since ? `at=gte.${encodeURIComponent(o.since)}` : "", o.until ? `at=lte.${encodeURIComponent(o.until)}` : ""].filter(Boolean).join("&");
    const rows = await this.q<LogDbRow[]>(`log_entries?${f}&select=*&order=at.desc&limit=${Math.min(5000, o.limit ?? 2000)}`);
    return rows.map(fromLogRow);
  }
}

interface LogDbRow { id: string; ws_id: string; account_id: string; at: string; area: string; entity: string; entity_id: string | null; campaign: string | null; from_value: string | null; to_value: string | null; source: string; tool: string | null; who: string | null; why: string | null; result: string | null; match_id: string | null; raw: Record<string, unknown> | null }
const nul = <T,>(v: T | undefined) => (v === undefined ? null : v);
export const logRow = (e: LogEntry): LogDbRow => ({
  id: e.id, ws_id: e.workspaceId, account_id: e.accountId, at: e.at, area: e.area, entity: e.entity, entity_id: nul(e.entityId), campaign: nul(e.campaign),
  from_value: nul(e.from), to_value: nul(e.to), source: e.source, tool: nul(e.tool), who: nul(e.who), why: nul(e.why), result: nul(e.result), match_id: nul(e.matchId),
  raw: { ...(e.raw ?? {}), ...(e.campaignId ? { campaignId: e.campaignId } : {}) },
});
export const fromLogRow = (r: LogDbRow): LogEntry => {
  const { campaignId, ...raw } = (r.raw ?? {}) as Record<string, unknown> & { campaignId?: string };
  const out: LogEntry = { id: r.id, workspaceId: r.ws_id, accountId: r.account_id, at: new Date(r.at).toISOString(), area: r.area as LogEntry["area"], entity: r.entity, source: r.source as LogEntry["source"], raw };
  if (r.entity_id) out.entityId = r.entity_id;
  if (r.campaign) out.campaign = r.campaign;
  if (campaignId) out.campaignId = campaignId;
  if (r.from_value != null) out.from = r.from_value;
  if (r.to_value != null) out.to = r.to_value;
  if (r.tool) out.tool = r.tool;
  if (r.who) out.who = r.who;
  if (r.why) out.why = r.why;
  if (r.result) out.result = r.result as LogEntry["result"];
  if (r.match_id) out.matchId = r.match_id;
  return out;
};
