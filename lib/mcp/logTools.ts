import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { loadLog, reportChange } from "../change-log";
import { AREAS } from "../rules/log-types";
import { cleanFilter, filterRows, flat, sortRows, summarize, type AccountLite, type LogSort } from "../rules/log-view";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import type { Workspace } from "../store/types";
import type { McpContext } from "./server";

/**
 * Rocco Logs in Claude (docs/LOGS.md). One log of every change to the Amazon account, whichever tool made it:
 *  - log_change: another tool (Amazon's own MCPs, Helium 10, Seller Central, a VA) reports what it just changed.
 *    Best effort: Claude calls it when the project instructions ask it to. Amazon's own records confirm it later.
 *  - account_log: the merged log with filters, short rows an AI can read.
 *  - account_log_summary: last N days per account (agencies: every account), outside changes, alerts.
 * All three only read or write Rocco's own log. Nothing here changes Amazon.
 */
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const own = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });

export const LOG_LIMITS_NOTE = "Sources: Rocco's own changes; changes other tools reported (best effort); Amazon's ads change history, pulled daily (Sponsored Products and Brands, exact time); Amazon's ads settings, checked about every 2 days (Sponsored Products, Brands and Display: budgets, on/off, bids, placements, names; only \"seen between\" two checks, not the exact time); a daily listing snapshot (title, bullets, search terms, description, price, status; two changes on the same day show as one); Amazon's listing change notices (title, bullets, description, images; Brand Registry ASINs, only once switched on in DataDoe); coupon and promotion versions; a weekly A+ check (that it changed, not what).";

const accountsOf = (ws: Workspace): AccountLite[] => (ws.amazon?.accounts ?? []).map((a) => ({ id: a.id, name: a.name, country: a.country }));
const AREA_IDS = AREAS.map((a) => a.id) as [string, ...string[]];

export function registerLogTools(server: McpServer, { store, ws, token }: McpContext) {
  const page = `${SITE.url}/w/${token}/log`;
  const accounts = accountsOf(ws);
  const accountFor = (q?: string) => (q ? accounts.find((a) => a.id === q || a.name.toLowerCase() === q.toLowerCase()) : undefined);
  const noAccount = () => fail(`Connect Amazon to Rocco first (free, read-only): ${SITE.url}/w/${token}`);

  server.registerTool("log_change", {
    title: "Log a change to the Amazon account",
    description: "Call this right after ANY tool (Amazon's Ads or Seller connectors, Helium 10, DataDive, a spreadsheet, a person in Seller Central) changes something in the Amazon account: a bid, budget, campaign on/off, keyword, negative, listing text, price, A+, images, coupon. One call per change. It only writes to Rocco's change log; it doesn't change Amazon. Rocco matches it with Amazon's own records later. Never put keys, passwords or customer details in it.",
    inputSchema: {
      area: z.enum(AREA_IDS).describe("What kind of change: bid, budget, state (on/off), target, negative, campaign, placement, listing, price, aplus, images, promo, stock, other."),
      entity: z.string().min(1).max(160).describe("What changed, in words: the keyword, target, campaign or SKU + field, e.g. \"keyword gym journal\" or \"HN-JOURNAL title\"."),
      tool: z.string().min(1).max(60).describe("The tool that made the change, e.g. \"Amazon Ads MCP\", \"Helium 10\", \"Seller Central\"."),
      account: z.string().max(80).optional().describe("Account name (needed when there's more than one)."),
      entity_id: z.string().max(80).optional().describe("Amazon's id if known (keyword id, target id, campaign id, SKU)."),
      campaign: z.string().max(160).optional(),
      from: z.string().max(600).optional().describe("Value before (bid, budget, old text)."),
      to: z.string().max(600).optional().describe("Value after."),
      why: z.string().max(400).optional().describe("Why it was changed, one line."),
      who: z.string().max(80).optional().describe("The person who asked for it, if known."),
      at: z.string().max(40).optional().describe("When (ISO time). Defaults to now. Within the last 7 days."),
    },
    annotations: own,
  }, async (x) => {
    if (!accounts.length) return noAccount();
    if (!(await spend(store, ws, "logReports"))) return fail(LIMIT_MSG.logReports);
    const e = await reportChange(store, ws, { ...x, entityId: x.entity_id, via: "connector" });
    if ("error" in e) return fail(e.error);
    const name = accounts.find((a) => a.id === e.accountId)?.name ?? "";
    return text(`Logged: ${name} · ${e.area} · ${e.entity}${e.from || e.to ? ` (${e.from ?? "–"} → ${e.to ?? "–"})` : ""} · by ${e.tool}. Rocco will match it with Amazon's own record after the next daily pull. Log: ${page}`);
  });

  server.registerTool("account_log", {
    title: "Change log",
    description: `Every change to the Amazon account(s) in one list, whichever tool made it: Rocco, tools that reported their changes, and changes Amazon recorded that no tool claimed ("outside Rocco"). Short rows, newest first by default. Filters: account, marketplace, area, source (rocco, reported, outside, amazon_history, snapshot_diff), tool, who, result, from/to dates (YYYY-MM-DD), night (made midnight-6am marketplace time), big (budget ×2, bid ×2 or ½, price ±20%, title), q (search). Read only. Use for "what changed in my account", "who changed this budget", "what did Helium 10 change last week". ${LOG_LIMITS_NOTE}`,
    inputSchema: {
      account: z.string().max(80).optional(), market: z.string().max(4).optional(), area: z.enum(AREA_IDS).optional(),
      source: z.enum(["rocco", "reported", "outside", "amazon_history", "snapshot_diff"]).optional(), tool: z.string().max(60).optional(), who: z.string().max(80).optional(),
      result: z.enum(["worked", "no_effect", "worse", "not_enough_data", "measuring", "reverted"]).optional(),
      from: z.string().max(10).optional(), to: z.string().max(10).optional(), night: z.boolean().optional(), big: z.boolean().optional(), q: z.string().max(80).optional(),
      sort: z.enum(["new", "old", "big", "impact", "busy"]).optional(), limit: z.number().int().min(1).max(200).optional(),
    },
    annotations: ro,
  }, async (x) => {
    if (!accounts.length) return noAccount();
    const acct = accountFor(x.account);
    if (x.account && !acct) return fail(`No account called "${x.account}". Accounts: ${accounts.map((a) => a.name).join(", ")}.`);
    const f = cleanFilter({ ...x, account: acct?.id, night: x.night, big: x.big });
    const since = f.from ? `${f.from}T00:00:00.000Z` : new Date(Date.now() - 366 * 86_400_000).toISOString();
    const all = await loadLog(store, ws, { since, accountId: acct?.id });
    const rows = sortRows(filterRows(all, f, accounts), (x.sort ?? "new") as LogSort, (id) => ws.amazon?.daily?.[id]);
    const n = x.limit ?? 50;
    if (!rows.length) return text(`No changes match. ${all.length ? `${all.length} changes in the log in all.` : "The log fills from the next daily pull."} ${LOG_LIMITS_NOTE}`);
    const lines = rows.slice(0, n).map((r) => {
      const v = flat(r, accounts);
      return `- ${v.at.slice(0, 16).replace("T", " ")} UTC | ${v.account} | ${v.area} | ${v.entity}${v.campaign && v.campaign !== v.entity ? ` in "${v.campaign}"` : ""}${v.from || v.to ? ` | ${v.from || "–"} → ${v.to || "–"}` : ""} | by ${v.tool}${v.who ? ` (${v.who})` : ""}${v.why ? ` | why: ${v.why.slice(0, 120)}` : ""}${v.result ? ` | result: ${v.result}` : ""}${v.seen_in_amazon_data === "no" ? " | not yet seen in Amazon's data" : ""}`;
    });
    return text([`${rows.length} change${rows.length === 1 ? "" : "s"}${rows.length > n ? `, first ${n}` : ""}:`, ...lines, "", `Full log with filters and downloads (CSV, JSON, Markdown): ${page}`].join("\n"));
  });

  server.registerTool("account_log_summary", {
    title: "Change log summary",
    description: "Last N days (default 7) per Amazon account: how many changes, by which tool, how many outside Rocco (no tool claimed them), changes where the account clearly got worse after (sales −15% and ACoS +5 points, account-wide, so a hint not proof), and alerts (budget doubled, bid doubled, title changed outside Rocco, price ±20%, money changes at night). For agencies: every account in one view. Read only.",
    inputSchema: { days: z.number().int().min(1).max(90).optional(), account: z.string().max(80).optional() },
    annotations: ro,
  }, async ({ days, account }) => {
    if (!accounts.length) return noAccount();
    const acct = accountFor(account);
    const d = days ?? 7;
    const since = new Date(Date.now() - d * 86_400_000).toISOString();
    const rows = await loadLog(store, ws, { since, accountId: acct?.id });
    const scope = acct ? accounts.filter((a) => a.id === acct.id) : accounts;
    const s = summarize(rows, scope, { days: d, daily: (id) => ws.amazon?.daily?.[id] });
    const lines = [`Since ${s.from} (${d} days):`, ""];
    for (const a of s.accounts) {
      const tools = Object.entries(a.byTool).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ");
      lines.push(`- ${a.name} (${a.country}): ${a.total} change${a.total === 1 ? "" : "s"}${tools ? ` (${tools})` : ""}; outside Rocco ${a.outside}; got worse after ${a.hurt}; alerts ${a.alerts}${a.last ? `; last ${a.last.slice(0, 10)}` : ""}`);
    }
    const al = s.alerts;
    if (al.length) lines.push("", "Alerts:", ...al.slice(0, 15).map((x) => `- ${x.text}`));
    lines.push("", LOG_LIMITS_NOTE, `Log: ${page}`);
    return text(lines.join("\n"));
  });
}
