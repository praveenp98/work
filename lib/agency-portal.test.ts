import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Who is signed in (lib/session.ts reads a cookie): set per test.
let signedIn: { email: string; name?: string } | null = null;
vi.mock("./session", async (orig) => ({ ...(await orig<typeof import("./session")>()), currentUser: async () => signedIn }));

import { MemoryStore } from "./store/memory";
import { setStoreForTests } from "./store";
import type { Action, Run, Snapshot, Workspace } from "./store/types";
import type { Proposal } from "./rules/types";
import { readLink, signLink } from "./agency/links";
import { buildClientReport, reportHtml, reportPdf } from "./agency/report";
import { agencyClientOf, clientContacts } from "./agency/channel";
import { makePdf } from "./pdf";
import { respectStrategy } from "./strategy";
import { createWorkspace } from "./workspace";
import { GET as portal } from "../app/c/[code]/route";
import { POST as agencyApi } from "../app/api/w/agency/route";
import { POST as approve } from "../app/api/w/approve/route";
import { GET as clientReportsCron } from "../app/api/cron/client-reports/route";

const MARK_A = "ALPHA-CLIENT-TERM", MARK_B = "BRAVO-CLIENT-TERM";
const P = (code: string, target: string, o: Partial<Proposal> = {}): Proposal => ({ code, kind: "negative", campaign: `${target} camp`, adGroup: "g", target, reason: `${target} wastes money`, valueMonthly: 40, undo: "u", ...o });

let store: MemoryStore, ws: Workspace, token: string;
beforeEach(async () => {
  signedIn = null;
  store = new MemoryStore(); setStoreForTests(store);
  ({ ws, token } = await createWorkspace(store));
  ws.licensed = true; ws.tier = "agency"; ws.seats = 10;
  ws.ownerEmail = "owner@agency.com"; ws.ownerVerified = true; ws.ownerName = "Olive";
  ws.members = [{ email: "pat@agency.com", role: "member", addedAt: "2026-01-01", addedBy: "owner@agency.com", joinedAt: "2026-01-02", name: "Pat", access: "proposer" }, { email: "vic@agency.com", role: "member", addedAt: "2026-01-01", addedBy: "owner@agency.com", access: "viewer" }];
  ws.amazon = { accounts: [{ id: "acct-a", name: "Client A", country: "US", connectedAt: "2026-01-01" }, { id: "acct-b", name: "Client B", country: "US", connectedAt: "2026-01-01" }] };
  ws.brands = { "Client A": {}, "Client B": {} };
  ws.whiteLabel = { name: "Northwind Growth", color: "#224466" };
  await store.saveWorkspace(ws);
  const now = new Date().toISOString();
  for (const [brand, m] of [["Client A", MARK_A], ["Client B", MARK_B]] as const) {
    await store.addRun({ id: `run-${brand}`, workspaceId: ws.id, brand, kind: "sp_search_term", createdAt: now, proposals: [P("N1", m)] } as Run);
    await store.addSnapshot({ id: `s-${brand}`, workspaceId: ws.id, brand, kind: "sp_search_term", createdAt: now, headline: m, stats: { spend: 100, sales: 400, acosPct: 25 } } as Snapshot);
    await store.addActions([{ id: `a-${brand}`, workspaceId: ws.id, brand, runId: "old", code: "N9", proposal: P("N9", `${m}-done`), appliedAt: now, followUpAt: now, status: "worked", result: { checkedAt: now, status: "worked", summary: "ok", savedEstimate: 30, basis: "measured" }, approvedBy: "Olive" } as Action]);
  }
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("signed client links", () => {
  it("round-trips, and refuses another purpose, a tampered code or an expired one", () => {
    const c = signLink("portal", { ws: "w1", account: "a1", v: 1 })!;
    expect(readLink("portal", c)).toMatchObject({ ws: "w1", account: "a1", v: 1 });
    expect(readLink("invite", c)).toBeNull();
    expect(readLink("portal", c.slice(0, -2) + "xx")).toBeNull();
    const body = Buffer.from(JSON.stringify({ ws: "w2", account: "a1", v: 1 })).toString("base64url");
    expect(readLink("portal", `${body}.${c.split(".")[1]}`)).toBeNull();
    expect(readLink("invite", signLink("invite", { ws: "w1", v: 1, exp: Date.now() - 1 }))).toBeNull();
  });
});

describe("client report and portal (white-label, one client only)", () => {
  it("client A's report has none of client B's data", async () => {
    const r = (await buildClientReport(store, ws, "acct-a"))!;
    const all = JSON.stringify(r) + reportHtml(r) + reportPdf(r).toString("latin1");
    expect(all).toContain(MARK_A);
    expect(all).not.toContain(MARK_B);
    expect(r.agency).toBe("Northwind Growth");
  });
  it("the portal shows the agency's brand and no Rocco name or link; revoking kills old links", async () => {
    signedIn = { email: "owner@agency.com" };
    const res = await agencyApi(new Request("https://x/api/w/agency", { method: "POST", body: JSON.stringify({ t: token, op: "portal", accountId: "acct-a" }) }));
    const { url } = (await res.json()) as { url: string };
    const code = url.split("/c/")[1];
    const page = await portal(new Request(url), { params: Promise.resolve({ code }) });
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain("Northwind Growth");
    expect(html).toContain(MARK_A);
    expect(html).not.toContain(MARK_B);
    expect(html.replace(/<script[^>]*ship-or-die[^>]*><\/script>/, "")).not.toMatch(/rocco/i);
    const pdf = await portal(new Request(`${url}?pdf=1`), { params: Promise.resolve({ code }) });
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    const bytes = Buffer.from(await pdf.arrayBuffer()).toString("latin1");
    expect(bytes.startsWith("%PDF-1.4")).toBe(true);
    expect(bytes).not.toMatch(/rocco/i);
    await agencyApi(new Request("https://x/api/w/agency", { method: "POST", body: JSON.stringify({ t: token, op: "portal", accountId: "acct-a", revoke: true }) }));
    expect((await portal(new Request(url), { params: Promise.resolve({ code }) })).status).toBe(404);
  });
  it("a portal link for another team's account is refused", async () => {
    const other = signLink("portal", { ws: ws.id, account: "someone-else", v: 1 })!;
    expect((await portal(new Request("https://x"), { params: Promise.resolve({ code: other }) })).status).toBe(404);
  });
});

describe("roles in the agency", () => {
  it("a proposer's tap puts changes forward; an approver's tap names the proposer in the change log", async () => {
    signedIn = { email: "pat@agency.com", name: "Pat" };
    const r = await approve(new Request("https://x/api/w/approve", { method: "POST", body: JSON.stringify({ t: token, brand: "Client A", codes: ["N1"] }) }));
    expect(await r.json()).toMatchObject({ ok: true, proposed: ["N1"] });
    expect((await store.getWorkspaceById(ws.id))!.proposed).toMatchObject([{ code: "N1", brand: "Client A", by: "Pat" }]);
    expect((await store.listActions(ws.id, { brand: "Client A" })).some((a) => a.code === "N1")).toBe(false);
  });
  it("a viewer can't approve or change agency settings", async () => {
    signedIn = { email: "vic@agency.com" };
    expect((await approve(new Request("https://x/api/w/approve", { method: "POST", body: JSON.stringify({ t: token, brand: "Client A", codes: ["N1"] }) }))).status).toBe(403);
    expect((await agencyApi(new Request("https://x", { method: "POST", body: JSON.stringify({ t: token, op: "portal", accountId: "acct-a" }) }))).status).toBe(403);
  });
  it("white-label and the client invite are owner-only", async () => {
    signedIn = { email: "pat@agency.com" };
    expect((await agencyApi(new Request("https://x", { method: "POST", body: JSON.stringify({ t: token, op: "white_label", name: "X" }) }))).status).toBe(403);
    signedIn = { email: "owner@agency.com" };
    const r = await agencyApi(new Request("https://x", { method: "POST", body: JSON.stringify({ t: token, op: "invite" }) }));
    const { url } = (await r.json()) as { url: string };
    expect(readLink("invite", url.split("/i/")[1])).toMatchObject({ ws: ws.id, v: 1 });
  });
});

describe("weekly client report email", () => {
  it("sends client A's PDF in the agency's name, once a week, only when email is on", async () => {
    signedIn = { email: "owner@agency.com" };
    const day = new Date().getUTCDay();
    await agencyApi(new Request("https://x", { method: "POST", body: JSON.stringify({ t: token, op: "schedule", accountId: "acct-a", to: "ceo@clienta.com", day }) }));
    vi.stubEnv("CRON_SECRET", "s");
    const call = () => clientReportsCron(new Request("https://x", { headers: { authorization: "Bearer s" } }));
    expect(await (await call()).json()).toMatchObject({ skipped: "email off" });
    vi.stubEnv("RESEND_API_KEY", "re_x"); vi.stubEnv("EMAIL_FROM", "Reports <reports@mail.example.com>");
    const sent: { from: string; to: string[]; html: string; attachments: { filename: string; content: string }[] }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); return Response.json({ id: "e1" }); }));
    expect(await (await call()).json()).toMatchObject({ sent: 1 });
    expect(sent[0].from).toBe("Northwind Growth <reports@mail.example.com>");
    expect(sent[0].to).toEqual(["ceo@clienta.com"]);
    const pdf = Buffer.from(sent[0].attachments[0].content, "base64").toString("latin1");
    expect(pdf).toContain(MARK_A);
    expect(pdf).not.toContain(MARK_B);
    expect(sent[0].html).not.toMatch(/rocco/i);
    expect(await (await call()).json()).toMatchObject({ sent: 0 }); // not twice in a week
  });
});

describe("channel protection", () => {
  it("an agency's client contacts (and their company domain) are never Rocco marketing leads", async () => {
    ws.clientReports = { "acct-a": { to: ["ceo@clienta.com", "someone@gmail.com"], day: 1, by: "Olive" } };
    await store.saveWorkspace(ws);
    expect(clientContacts(ws).domains.has("gmail.com")).toBe(false);
    expect(await agencyClientOf(store, "CEO@clienta.com")).toBe(true);
    expect(await agencyClientOf(store, "ops@clienta.com")).toBe(true);
    expect(await agencyClientOf(store, "other@gmail.com")).toBe(false);
  });
});

describe("per-client strategy", () => {
  const up = P("B1", "kw", { kind: "bid", current: 1, proposed: 1.2, before: { spendPerDay: 1, salesPerDay: 1, clicksPerDay: 1, ordersPerDay: 1, acos: 0.6 } });
  const cut = P("B2", "kw2", { kind: "bid", current: 1, proposed: 0.8 });
  it("ACoS ceiling holds raises on anything above it (limit)", () => {
    expect(respectStrategy({ acosCeiling: 0.5 }, [up, cut]).kept.map((p) => p.code)).toEqual(["B2"]);
    expect(respectStrategy({ acosCeiling: 0.7 }, [up]).kept).toHaveLength(1);
  });
  it("TACoS target holds every raise while above it", () => {
    expect(respectStrategy({ tacosTarget: 0.1 }, [up, cut], { tacos: 0.15 }).held.map((x) => x.p.code)).toEqual(["B1"]);
  });
  it("launch holds cuts until its end date; seasonal holds budget cuts", () => {
    expect(respectStrategy({ phase: "launch", phaseUntil: "2099-01-01" }, [cut]).kept).toHaveLength(0);
    expect(respectStrategy({ phase: "launch", phaseUntil: "2000-01-01" }, [cut]).kept).toHaveLength(1);
    expect(respectStrategy({ phase: "seasonal" }, [P("G1", "c", { kind: "budget", current: 50, proposed: 30 })]).kept).toHaveLength(0);
  });
});

describe("PDF writer", () => {
  it("writes a valid multi-page PDF with a correct xref", () => {
    const b = makePdf(Array.from({ length: 120 }, (_, i) => ({ text: `Line ${i} → café (x)`, size: 12 })), { footer: "Prepared by X" });
    const s = b.toString("latin1");
    expect(s.startsWith("%PDF-1.4")).toBe(true);
    expect(Number(s.match(/\/Count (\d+)/)![1])).toBeGreaterThan(1);
    const xref = Number(s.match(/startxref\n(\d+)/)![1]);
    expect(s.slice(xref, xref + 4)).toBe("xref");
    const first = Number(s.match(/xref\n0 \d+\n0000000000 65535 f \n(\d{10})/)![1]);
    expect(s.slice(first, first + 7)).toBe("1 0 obj");
    expect(s).toContain("Line 5 -> caf \\(x\\)");
  });
});
