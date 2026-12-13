import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hasAccess, isAudit } from "../access";
import { withAmazon, type Approval } from "../amazon/guard";
import { createExactCampaign } from "../create-campaign";
import { currencyOf, money } from "../currency";
import { datadoeOn } from "../datadoe";
import { AUDIT_READ_ONLY } from "../free-audit";
import { ACTION, CATS, type Job } from "../jobs";
import { makeApproved } from "../make-approved";
import { basisKey } from "../manager";
import { jobsForMode, modeOf } from "../modes";
import { hireUrl } from "../paywall";
import { createDefenseCampaign, createRankCampaign } from "../pro-apply";
import { noteRoccoPrice } from "../reseller-amazon";
import { permit } from "../roles";
import type { Proposal } from "../rules/types";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import type { Snapshot, Store, Workspace } from "../store/types";
import { todaysWork } from "../today";
import { trackServer } from "../track-server";
import { canUndo, undoInAmazon } from "../undo";
import { applyChanges, brandSettings, buildBrief, expandCodes, latestRuns } from "../workspace";
import type { McpContext } from "./server";

/**
 * Amazon through Claude (Dec 9): the Rocco connector reads today's jobs (the same ones the dashboard shows) and makes
 * the ones the seller approves, through the same gateway as the dashboard: paid plan, approver role, plan gate, stale
 * check, daily write cap, a logged change with who approved it, and Undo.
 *
 * Two steps, so Claude can't make a change the seller didn't see: prepare_changes lists exactly what will change and
 * returns a one-time confirm id (15 minutes, these codes only); make_changes runs only with that id, after the seller
 * said yes in the chat.
 */
export const CONFIRM_MINUTES = 15;
/** Who approved, in the change log, for changes approved in Claude through the team's connector. */
export const MCP_WHO = "the team in Claude (Rocco connector)";
const MAX_ITEMS = 12;

const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const prep = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }; // saves a confirm id, changes nothing in Amazon
const live = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true }; // changes the seller's Amazon account
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });
const brandArg = z.string().max(80).optional().describe("Brand / Amazon account name. Defaults to the first one.");
const s = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const approvable = (j: Pick<Job, "mode" | "codes">) => j.mode !== "manual" && j.codes.length > 0;
const isCreate = (p: Pick<Proposal, "kind">) => p.kind === "harvest" || p.kind === "defense" || p.kind === "rank";

/** Today's work for one brand: the dashboard's own pipeline (lib/today.ts) plus the 30-day numbers it's judged on. */
export async function todayFor(store: Store, ws: Workspace, want?: string) {
  const [brief, actions, runs] = await Promise.all([buildBrief(store, ws), store.listActions(ws.id, { limit: 100 }), store.listRuns(ws.id, { limit: 60 })]);
  const brands = brief.perBrand.filter((b) => b.trends.length || b.open.length);
  const b = (want ? brief.perBrand.find((x) => x.brand.toLowerCase() === want.toLowerCase()) : undefined) ?? brands[0] ?? brief.perBrand[0];
  if (!b) return null;
  const latest = (k: string): Snapshot | undefined => b.trends.find((t) => t.kind === k)?.latest;
  const st = latest("sp_search_term"), biz = latest("business_report"), inv = latest("inventory"), lh = latest("listing_health");
  const tacos = st && biz && Number(biz.stats.sales) > 0 ? Math.round((Number(st.stats.spend) / Number(biz.stats.sales)) * 1000) / 10 : null;
  const w = todaysWork(ws, { brand: b.brand, open: b.open, actions, runs, tacos, inv, biz, lh });
  const account = ws.amazon?.accounts?.find((a) => a.name === b.brand);
  const { shown, hidden } = jobsForMode(w.jobs, modeOf(ws, account));
  return { ...w, brand: b.brand, brands: brands.map((x) => x.brand), account, st, biz, tacos, jobs: [...shown, ...hidden], target: Math.round(brandSettings(ws, b.brand).targetAcos * 100) };
}

const acosText = (a?: { spend: number; sales: number }) => (!a ? "" : a.sales > 0 ? `${Math.round((a.spend / a.sales) * 100)}% ACoS` : "spend with no sales");

function jobBlock(j: Job, m: (n: number) => string): string[] {
  const L = [`**${j.icon} ${j.title}**${j.acos ? ` · last 30 days: ${m(j.acos.spend)} spend, ${m(j.acos.sales)} sales (${acosText(j.acos)})` : ""}`, j.summary];
  if (j.why) L.push(`_Why now: ${j.why}_`);
  L.push(approvable(j) ? `In Amazon: ${j.action || ACTION[j.kind]}` : `Steps for you${j.manualWhy ? ` (${j.manualWhy})` : ""}: ${j.steps ?? j.action}`);
  for (const it of j.items.slice(0, MAX_ITEMS)) L.push(`- ${approvable(j) ? `**${it.code}** ` : ""}${it.label}${it.detail ? `: ${it.detail}` : ""}${it.tag && it.tag !== "new" ? ` (${it.tag})` : ""}`);
  if (j.items.length > MAX_ITEMS) L.push(`- …and ${j.items.length - MAX_ITEMS} more`);
  if (approvable(j)) L.push(`Codes: ${j.codes.join(", ")}`);
  return L;
}

export function registerAmazonTools(server: McpServer, { store, ws, token }: McpContext) {
  const dash = `${SITE.url}/w/${token}`;

  server.registerTool("todays_jobs", {
    title: "Today's jobs in Amazon",
    description: "The seller's work for today, from their connected Amazon account: the same jobs and codes as the Rocco dashboard, grouped in sections (stock, searches to block, bids, budgets, new campaigns, coupons & promotions, listings), each with exactly what changes in Amazon and the ACoS of what it touches, plus the account's 30-day sales, ad spend, ACoS and TACoS. Use for \"what should I do today\", \"check my account\", \"what's Rocco found\". Read only.",
    inputSchema: { brand: brandArg },
    annotations: ro,
  }, async ({ brand }) => {
    const t = await todayFor(store, ws, brand);
    if (!t) return fail(`No Amazon data yet. Connect Amazon on the dashboard (${dash}) or analyze a report with analyze_report.`);
    const m = (n: number) => money(n, currencyOf(t.account?.country));
    const direct = datadoeOn() && !!t.account;
    const L = [`## Today's work · ${t.brand}${t.brands.length > 1 ? ` (other accounts: ${t.brands.filter((x) => x !== t.brand).join(", ")})` : ""}`];
    const nums = [
      t.biz && `sales ${m(Number(t.biz.stats.sales))}`,
      t.st && `ad spend ${m(Number(t.st.stats.spend))}`,
      t.st && `ad sales ${m(Number(t.st.stats.sales))}`,
      t.st && `ACoS ${Math.round(Number(t.st.stats.acosPct))}% (target ${t.target}%)`,
      t.tacos !== null && `TACoS ${t.tacos}%`,
    ].filter(Boolean);
    if (nums.length) L.push(`Last 30 days: ${nums.join(" · ")}`);
    if (t.planOk && t.plan?.brief) L.push("", `_${t.plan.brief}_`);
    if (!t.jobs.length) L.push("", "Nothing to do today: no change passes Rocco's checks right now. Rocco looks again after the next data pull.");
    for (const c of CATS) {
      const js = t.jobs.filter((j) => j.cat === c.id);
      if (!js.length) continue;
      L.push("", `### ${c.title}`);
      for (const j of js) L.push(...jobBlock(j, m), "");
    }
    const extra = [t.strat.held.length && `${s(t.strat.held.length, "change")} held back by the strategy, stock or Buy Box`, t.held > 0 && `${s(t.held, "fix")} this account usually skips`, t.cooling > 0 && `${s(t.cooling, "change")} resting (changed in the last 7 days)`].filter(Boolean);
    if (extra.length) L.push(`_Not shown: ${extra.join("; ")}._`);
    if (isAudit(ws)) L.push("", `This is the free first look: read only. ${AUDIT_READ_ONLY} ${hireUrl(ws)}`);
    else if (!hasAccess(ws)) L.push("", `Making changes needs an active Rocco: ${hireUrl(ws)}`);
    else if (direct) L.push("", "**To make jobs in Amazon:** ask the seller which ones (whole jobs or single codes), then call prepare_changes with those codes. Never pick for them.");
    else L.push("", "Amazon isn't connected to Rocco directly, so Rocco can't make these itself: use export_changes to apply them with Amazon's Ads connector, then apply_changes to log them.");
    L.push(`_Dashboard: ${dash}_`);
    return text(L.join("\n"));
  });

  /** Checks shared by prepare and make: null when this request may make changes in Amazon, else why not. */
  async function mayChange(): Promise<string | null> {
    if (isAudit(ws)) return `${AUDIT_READ_ONLY} ${hireUrl(ws)}`;
    if (!hasAccess(ws)) return `Making changes in Amazon needs an active Rocco: ${hireUrl(ws)}`;
    const no = await permit(ws, "approve");
    if (no) return ws.signInRequired ? `Your team requires sign-in to make changes, so approvals can't come from the connector. Approve on the dashboard: ${dash}` : no;
    if (!datadoeOn()) return "Rocco's Amazon connection is switched off right now. Nothing was changed.";
    return null;
  }

  server.registerTool("prepare_changes", {
    title: "Prepare changes for the seller's yes",
    description: `Step 1 of 2 before anything changes in Amazon. Pass the codes the seller chose from todays_jobs (e.g. ["N1-N4", "B2"]). Returns exactly what will change in Amazon, what can't be made (steps instead), and a one-time confirm_id valid for ${CONFIRM_MINUTES} minutes for these codes only. Changes nothing in Amazon. Show the list to the seller word for word and ask them to say yes before calling make_changes.`,
    inputSchema: { codes: z.array(z.string().max(40)).min(1).max(100).describe('Codes like ["N1-N4", "B2"]'), brand: brandArg },
    annotations: prep,
  }, async ({ codes, brand }) => {
    const no = await mayChange();
    if (no) return fail(no);
    const t = await todayFor(store, ws, brand);
    const acct = t?.account;
    if (!t || !acct) return fail(`This Amazon account isn't connected to Rocco. Connect it on the dashboard: ${dash}`);
    const want = [...new Set(expandCodes(codes))];
    if (!want.length) return fail('No codes I can read. Use the codes from todays_jobs, like "N1-N4" or "B2".');
    const jobOf = new Map(t.jobs.flatMap((j) => j.codes.map((c) => [c, j] as const)));
    const ok = want.filter((c) => { const j = jobOf.get(c); return !!j && approvable(j) && t.byCode.has(c); });
    const manual = want.filter((c) => { const j = jobOf.get(c); return !!j && !approvable(j); });
    const unknown = want.filter((c) => !jobOf.has(c));
    if (!ok.length) return fail([`None of these can be made in Amazon from here.`, manual.length ? `Steps for you, not one-tap changes: ${manual.join(", ")}.` : "", unknown.length ? `Not in today's jobs (made already, held back or from an older list): ${unknown.join(", ")}. Call todays_jobs for today's codes.` : ""].filter(Boolean).join(" "));
    const id = randomBytes(4).toString("hex");
    ws.mcpConfirm = { id, brand: t.brand, codes: ok, keys: Object.fromEntries(ok.map((c) => [c, basisKey(t.byCode.get(c)!)])), at: new Date().toISOString() };
    await store.saveWorkspace(ws);
    const m = (n: number) => money(n, currencyOf(acct.country));
    const L = [`## Ready to make in Amazon · ${acct.name} (${s(ok.length, "change")})`];
    for (const j of t.jobs) {
      const mine = j.items.filter((it) => ok.includes(it.code));
      if (!mine.length) continue;
      L.push("", `**${j.icon} ${j.title}**`, `In Amazon: ${j.action || ACTION[j.kind]}`);
      L.push(...mine.map((it) => `- **${it.code}** ${it.label}${it.detail ? `: ${it.detail}` : ""}`));
      if (j.acos) L.push(`_Last 30 days of what this touches: ${m(j.acos.spend)} spend, ${m(j.acos.sales)} sales (${acosText(j.acos)})._`);
    }
    if (manual.length) L.push("", `Not included (steps for you, see todays_jobs): ${manual.join(", ")}.`);
    if (unknown.length) L.push("", `Not included (not in today's jobs): ${unknown.join(", ")}.`);
    L.push("", `**Ask the seller, in these words:** "Make these ${s(ok.length, "change")} in ${acct.name} on Amazon now? Each one is logged and can be undone."`,
      `Only after they clearly say yes, call make_changes with confirm_id "${id}". If they change the list, call prepare_changes again. This id works once and expires in ${CONFIRM_MINUTES} minutes.`);
    return text(L.join("\n"));
  });

  server.registerTool("make_changes", {
    title: "Make the approved changes in Amazon",
    description: "Step 2 of 2: makes the changes from prepare_changes in the seller's Amazon account (dry run first, then live), logs each one with who approved it, and returns the result per change. Only call after the seller said yes in this chat to the exact list prepare_changes returned. Needs the confirm_id from prepare_changes.",
    inputSchema: { confirm_id: z.string().min(4).max(40).describe("The confirm_id prepare_changes returned.") },
    annotations: live,
  }, async ({ confirm_id }) => {
    const c = ws.mcpConfirm;
    if (!c || c.id !== confirm_id.trim()) return fail("That confirm id isn't valid (it may have been used already). Call prepare_changes again and ask the seller.");
    if (Date.now() - new Date(c.at).getTime() > CONFIRM_MINUTES * 60_000) return fail(`That confirm id expired (${CONFIRM_MINUTES} minutes). Call prepare_changes again so the seller sees today's numbers.`);
    const no = await mayChange();
    if (no) return fail(no);
    // One use only: cleared before anything is made.
    ws.mcpConfirm = undefined;
    await store.saveWorkspace(ws);
    const account = ws.amazon?.accounts?.find((a) => a.name === c.brand) ?? ws.amazon?.accounts?.[0];
    if (!account) return fail("That Amazon account isn't connected anymore. Nothing was changed.");
    const props = new Map<string, { p: Proposal; runId: string }>();
    for (const r of await latestRuns(store, ws, c.brand)) for (const p of r.proposals) props.set(p.code, { p, runId: r.id });
    // Codes restart every run: if the data refreshed since the seller saw the list, a code can mean another keyword now.
    if (c.codes.some((code) => { const x = props.get(code); return !x || basisKey(x.p) !== c.keys[code]; })) {
      return fail("Today's jobs refreshed with new numbers since the seller saw this list. Nothing was changed. Call todays_jobs and prepare_changes again.");
    }
    const approval: Extract<Approval, { by: "person" }> = { by: "person", who: MCP_WHO };
    const byLine = " · approved in Claude (Rocco connector)";
    const creates = c.codes.filter((code) => isCreate(props.get(code)!.p));
    const rest = c.codes.filter((code) => !creates.includes(code));
    trackServer(ws.id, "job_approved", { kind: String(props.get(c.codes[0])!.p.kind), mode: "mcp", changes: c.codes.length, plan: ws.plan });
    const L: string[] = [];
    let made = 0, failed = 0;
    if (rest.length) {
      const r = await makeApproved(store, ws, { brand: c.brand, account, codes: rest, props, approval, byLine });
      if (!r.ok) return fail(`${r.error} Nothing else was changed.`);
      for (const x of r.results) {
        const p = props.get(x.code)!.p;
        if (x.status === "applied") { made++; L.push(`- ✅ **${x.code}** ${p.target}: made${x.actionId ? ` (Amazon action ${x.actionId.slice(0, 8)})` : ""}${x.paused ? `, paused ${s(x.paused, "ad")}` : ""}`); }
        else { if (x.status === "failed") failed++; L.push(`- ${x.status === "failed" ? "⚠️" : "✋"} **${x.code}** ${p.target}: not made. ${x.reason}${x.how ? ` Steps: ${x.how}` : ""}`); }
      }
    }
    // New campaigns (H winners → exact / product-targeting campaign; E brand defense; R/K rank): built step by step (lib/create-campaign.ts, lib/pro-apply.ts).
    for (const group of (["harvest", "defense", "rank"] as const).map((k) => creates.filter((code) => props.get(code)!.p.kind === k))) {
      if (!group.length) continue;
      if (!(await spend(store, ws, "campaigns"))) { L.push(`- ⚠️ ${group.join(", ")}: ${LIMIT_MSG.campaigns}`); continue; }
      const ps = group.map((code) => props.get(code)!.p);
      const defense = ps[0].kind === "defense", rank = ps[0].kind === "rank";
      const label = defense ? "brand defense campaign" : rank ? "rank campaign" : "new exact campaign";
      const r = await withAmazon(store, ws, approval, () => (defense ? createDefenseCampaign : rank ? createRankCampaign : createExactCampaign)({ id: account.id, country: account.country }, ps, `rocco:${ws.id}:create:${group.join(",")}`));
      const patch = (defense || rank) && r.campaignId ? Object.fromEntries(ps.map((p) => [p.code, { ids: { ...(p.ids ?? {}), campaignId: r.campaignId } }])) : undefined;
      if (r.status === "applied") {
        made += group.length;
        await applyChanges(store, ws, group, { brand: c.brand, patch, note: `${label} made by Rocco in Amazon (${r.done.join(", ")})${byLine}`, meta: { accountId: account.id, proposedBy: "Rocco", approvedBy: MCP_WHO } });
        L.push(`- ✅ ${group.join(", ")}: ${label} made (${r.done.join(", ")})`);
      } else { if (r.status === "failed") failed += group.length; L.push(`- ${r.status === "failed" ? "⚠️" : "✋"} ${group.join(", ")}: not made. ${r.reason ?? ""}${r.done.length ? ` Done before it stopped: ${r.done.join(", ")}.` : ""}`); }
    }
    return text([`## ${made ? `Made ${s(made, "change")} in ${account.name}` : "Nothing was made"}${failed ? ` · ${failed} didn't go through` : ""}`, ...L, "",
      made ? `Each change is in the change log (list_changes) with "approved in Claude". Rocco checks the results on a later data pull. To put one back: undo_change with its id from list_changes.` : "", `_Dashboard: ${dash}_`].filter(Boolean).join("\n"));
  });

  server.registerTool("undo_change", {
    title: "Undo a change in Amazon",
    description: "Puts one change Rocco made back the way it was in Amazon (old bid, old budget, removes an added negative, pauses a new campaign, turns paused ads back on) and marks it undone in the change log. Use the 8-character id from list_changes. Only when the seller asked to undo that change.",
    inputSchema: { change_id: z.string().min(4).max(40).describe("The id from list_changes (first 8 characters are enough).") },
    annotations: live,
  }, async ({ change_id }) => {
    const no = await mayChange();
    if (no) return fail(no);
    const id = change_id.trim().toLowerCase();
    const a = (await store.listActions(ws.id, { limit: 500 })).find((x) => x.id.toLowerCase().startsWith(id));
    if (!a) return fail("I can't find that change. Use the id from list_changes.");
    if (!canUndo(a)) return fail(a.status === "reverted" ? "Already undone." : `This one can't be undone automatically. Steps: ${a.proposal.undo}`);
    const acct = ws.amazon?.accounts?.find((x) => x.name === a.brand) ?? (ws.amazon?.accounts?.length === 1 ? ws.amazon.accounts[0] : undefined);
    if (!acct) return fail("That Amazon account isn't connected anymore.");
    if (!(await spend(store, ws, "writes", 1))) return fail(LIMIT_MSG.writes);
    const u = await withAmazon(store, ws, { by: "undo", who: MCP_WHO }, () => undoInAmazon(acct.id, a));
    if (!u.ok) return fail(u.error);
    a.status = "reverted";
    a.note = `${a.note ? `${a.note} · ` : ""}undone in Amazon (${u.back}) · undone in Claude (Rocco connector)`;
    await store.saveAction(a);
    // Reseller price undo: Rocco's own price, so repricer detection (lib/repricer.ts) doesn't count it as a repricer's.
    if (a.proposal.kind === "price" && typeof a.proposal.current === "number") await noteRoccoPrice(store, ws.id, acct.id, [{ sku: a.proposal.target, price: a.proposal.current }]).catch(() => undefined);
    return text(`Undone in Amazon: **${a.code}** ${a.proposal.target} (${u.back}). The change log shows it as undone.`);
  });
}

