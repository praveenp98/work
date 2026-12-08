import { asPerson, asUndo } from "@/lib/amazon/approve";
import { NextResponse } from "next/server";
import { refusal } from "@/lib/plan-gate";
import { hasAccess, isAudit } from "@/lib/access";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { aplusProblems, canAplus, draftAplus, hasAplus, newAplus, submitAplus, type AplusDraft } from "@/lib/aplus";
import { currencyOf } from "@/lib/currency";
import { datadoeOn, missingCogs, runAction, upsertCogs } from "@/lib/datadoe";
import { LAUNCH, launchProduct, planLaunch, suggestKeywords } from "@/lib/launch";
import { randomUUID } from "node:crypto";
import { allow } from "@/lib/human";
import { adGroupMap, termsForProduct } from "@/lib/term-products";
import { attributeBody, checkCopy, fetchListings, isSuppressed, keywordPlan, newEdit, updateBody, verifiedWrite, type Listing } from "@/lib/listings";
import { cogsRows } from "@/lib/profit";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { approvedBy } from "@/lib/team";
import { trackServer } from "@/lib/track-server";
import { brandSettings, loadWorkspace } from "@/lib/workspace";
import type { TermLite } from "@/lib/rules/terms";

/**
 * Products: profit per product + listing work, for one connected Amazon account.
 *  { t, account, op: "cogs", items: [{ sku, asin?, cost, shipping }] }   save product costs to DataDoe
 *  { t, account, op: "missing" }                                         products sold without a cost yet
 *  { t, account, op: "listing", sku }                                    live listing + keyword plan + issues + A+ status
 *  { t, account, op: "keywords"|"title"|"bullets", sku, value }          verified write, old value saved for undo
 *  { t, account, op: "attribute", sku, productType, attribute, value }   fix one Amazon listing issue
 *  { t, account, op: "undo", edit }                                      put the old value back
 *  { t, account, op: "aplus_draft", sku } · { op: "aplus_submit", sku, asin, draft }
 *  { t, account, op: "launch_plan", sku } · { op: "launch", sku, budget, keywords } · { op: "launch_pause", launch }
 *     Launch ads for a product with no ads (lib/launch.ts): Amazon's suggested keywords + bids, one tap, pause = undo.
 */
export const maxDuration = 300;

type Body = { t?: string; account?: string; op?: string; sku?: string; asin?: string; value?: unknown; items?: unknown; productType?: string; attribute?: string; edit?: string; draft?: AplusDraft; budget?: unknown; keywords?: unknown; launch?: string };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  // The free first look reads (listing plan, missing costs, a launch plan); every write opens the hire sheet (402).
  if (!hasAccess(ws) && !(isAudit(ws) && ["listing", "missing", "launch_plan"].includes(String(b.op)))) return NextResponse.json(isAudit(ws) ? { ok: false, audit: true, error: AUDIT_READ_ONLY } : { ok: false, error: "Hire Rocco to work on your listings." }, { status: 402 });
  // Rocco Reseller: profit per product and product costs stay; listing edits and A+ are Hire Rocco (lib/plan-gate.ts).
  { const no = b.op === "cogs" || b.op === "missing" ? null : refusal(ws, String(b.op).startsWith("launch") ? "ads" : String(b.op).startsWith("aplus") ? "aplus" : "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); }
  if (!datadoeOn()) return NextResponse.json({ ok: false, error: "Connect Amazon first." }, { status: 400 });
  const account = ws.amazon?.accounts?.find((a) => a.id === b.account);
  if (!account) return NextResponse.json({ ok: false, error: "Pick an Amazon account." }, { status: 400 });
  if (!allow(`products:${ws.id}`, 60, 10 * 60_000)) return NextResponse.json({ ok: false, error: "That's a lot of requests. Give it a minute." }, { status: 429 });
  const by = (await approvedBy(ws)).replace(" · approved by ", "") || "the owner";
  const save = async () => store.saveWorkspace(ws);

  // ---- profit: product costs ----
  if (b.op === "missing") {
    const m = await missingCogs(account.id).catch(() => null);
    return NextResponse.json({ ok: !!m, missing: m?.items ?? [], count: m?.missingItemsCount ?? 0 });
  }
  if (b.op === "cogs") {
    const items = (Array.isArray(b.items) ? b.items : []).map((x) => x as { sku?: unknown; asin?: unknown; cost?: unknown; shipping?: unknown }).map((x) => ({ sku: String(x.sku ?? "").trim().slice(0, 64), asin: x.asin ? String(x.asin).slice(0, 10) : undefined, cost: Number(x.cost), shipping: Number(x.shipping ?? 0) || 0 }));
    // Effective 180 days back so the profit already shown gets restated with the real cost.
    const rows = cogsRows(items, currencyOf(account.country).code, new Date(Date.now() - 180 * 86_400_000).toISOString().slice(0, 10));
    if (!rows.length) return NextResponse.json({ ok: false, error: "Enter a cost per unit for at least one product." }, { status: 400 });
    try {
      const r = await upsertCogs(account.id, rows);
      trackServer(ws.id, "cogs_saved", { products: rows.length });
      return NextResponse.json({ ok: true, saved: r.upsertedCount ?? rows.length });
    } catch (e) {
      return NextResponse.json({ ok: false, error: `DataDoe didn't take the costs: ${e instanceof Error ? e.message.slice(0, 160) : "try again"}` }, { status: 502 });
    }
  }

  const sku = String(b.sku ?? "").trim();
  const terms = ((await store.listSnapshots(ws.id, { brand: account.name, kind: "sp_search_term", limit: 1 }))[0]?.extra?.terms ?? []) as TermLite[];
  const settings = brandSettings(ws, account.name);
  const never = [...(settings.protectedTerms ?? []), ...(settings.protectedCampaigns ?? [])];

  if (b.op === "listing") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    const r = await fetchListings(account.id, [sku]);
    const l = r.listings[0];
    if (!l) return NextResponse.json({ ok: false, error: r.error ?? "Amazon didn't return this listing." });
    // Only searches that sold through ad groups advertising this exact product (lib/term-products.ts).
    const mine = termsForProduct(terms, [sku, l.asin ?? ""], await adGroupMap(store, ws, account.id));
    const aplus = canAplus(account.country) && l.asin ? await hasAplus(account.id, l.asin) : null;
    return NextResponse.json({ ok: true, listing: l, plan: { ...keywordPlan(l, mine.terms, never), shared: mine.shared, linked: mine.linked }, suppressed: isSuppressed(l), aplus: { possible: canAplus(account.country), has: aplus }, edits: (ws.amazon?.listingEdits ?? []).filter((e) => e.sku === sku && e.account === account.id).slice(-10) });
  }

  if (b.op === "keywords" || b.op === "title" || b.op === "bullets" || b.op === "attribute") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const cur = (await fetchListings(account.id, [sku])).listings[0] as Listing | undefined;
    if (!cur) return NextResponse.json({ ok: false, error: "Couldn't read the listing from Amazon right now, so nothing was changed." });
    let before: string | string[], after: string | string[], write;
    if (b.op === "attribute") {
      const attr = String(b.attribute ?? "").slice(0, 64), value = String(b.value ?? "").trim().slice(0, 1000);
      if (!attr || !value || !(b.productType || cur.productType)) return NextResponse.json({ ok: false, error: "Fill in the value Amazon asked for." }, { status: 400 });
      before = ""; after = value;
      write = attributeBody(sku, String(b.productType || cur.productType), account.country, attr, value);
    } else {
      const field = b.op;
      after = field === "bullets" ? (Array.isArray(b.value) ? (b.value as unknown[]).map(String) : []) : String(b.value ?? "").trim();
      const problem = field === "keywords" ? (new TextEncoder().encode(String(after)).length > 249 ? "Backend search terms must stay under 250 bytes." : null) : checkCopy(field, after);
      if (problem) return NextResponse.json({ ok: false, error: problem }, { status: 400 });
      before = field === "keywords" ? cur.keywords : field === "title" ? cur.title : cur.bullets;
      write = updateBody(sku, account.country, field, after);
    }
    const key = `rocco:${ws.id}:list:${sku}:${b.op}:${JSON.stringify(after).length}:${Date.now().toString(36)}`;
    const res = await asPerson(store, ws, () => verifiedWrite(account.id, write, key));
    const edit = newEdit({ account: account.id, sku, asin: cur.asin, by, field: b.op, attribute: b.op === "attribute" ? String(b.attribute) : undefined, productType: cur.productType, before, after, status: res.ok ? (res.pending ? "pending" : "applied") : "failed", actionId: res.actionId, error: res.error });
    if (res.ok) { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), listingEdits: [...(ws.amazon?.listingEdits ?? []), edit].slice(-300) }; await save(); }
    trackServer(ws.id, "listing_edit", { field: b.op, ok: res.ok });
    return NextResponse.json({ ok: res.ok, edit, warnings: res.warnings, error: res.error });
  }

  if (b.op === "undo") {
    const e = ws.amazon?.listingEdits?.find((x) => x.id === b.edit && x.account === account.id);
    if (!e || e.status === "undone") return NextResponse.json({ ok: false, error: "Nothing to undo." }, { status: 400 });
    if (e.field === "attribute") return NextResponse.json({ ok: false, error: "Attribute fixes can't be reverted automatically. Change it back in Seller Central if you need to." }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const res = await asPerson(store, ws, () => verifiedWrite(account.id, updateBody(e.sku, account.country, e.field as "keywords" | "title" | "bullets", e.before), `rocco:${ws.id}:undo:${e.id}`));
    if (res.ok) { e.status = "undone"; await save(); }
    return NextResponse.json({ ok: res.ok, error: res.error });
  }

  // ---- launch ads for a product with no ads (lib/launch.ts) ----
  if (b.op === "launch_plan" || b.op === "launch") {
    const p = ws.amazon?.products?.[account.id]?.items.find((x) => x.sku === sku);
    if (!sku || !p?.asin) return NextResponse.json({ ok: false, error: "Which product? (It needs an ASIN in the profit data.)" }, { status: 400 });
    if (account.ads === false) return NextResponse.json({ ok: false, error: "Connect your Amazon Ads account first (Connect page)." }, { status: 400 });
    const map = await adGroupMap(store, ws, account.id);
    const live = map ? Object.values(map).filter((list) => list.includes(sku) || list.includes(p.asin)).length : 0;
    if (live) return NextResponse.json({ ok: false, error: `This product already has ads running (${live} ad group${live === 1 ? "" : "s"}). Rocco's daily jobs tune those instead.` });
    const sug = await suggestKeywords(account.id, p.asin, `rocco:${ws.id}:launchrec:${p.asin}:${new Date().toISOString().slice(0, 10)}`);
    if (!sug.ok && b.op === "launch_plan") return NextResponse.json({ ok: false, error: `Amazon didn't give keyword suggestions right now (${sug.error}). Try again in a minute.` });
    if (b.op === "launch_plan") return NextResponse.json({ ok: true, plan: planLaunch({ sku, asin: p.asin, title: p.title }, sug.keywords), breakevenAcos: p.breakevenAcos });
    // Keep only keywords Amazon suggested (the seller can untick, never add made-up ones or change bids blind).
    const picked = new Set((Array.isArray(b.keywords) ? b.keywords : []).map((k) => String(k).toLowerCase()));
    const plan = planLaunch({ sku, asin: p.asin, title: p.title }, sug.keywords.filter((k) => picked.has(k.keyword)), Number(b.budget) || LAUNCH.budget);
    if (!(await spend(store, ws, "campaigns", 2))) return NextResponse.json({ ok: false, error: LIMIT_MSG.campaigns }, { status: 429 });
    const id = randomUUID();
    trackServer(ws.id, "job_approved", { kind: "launch", mode: "create", changes: plan.keywords.length });
    const r = await asPerson(store, ws, () => launchProduct({ id: account.id, country: account.country }, plan, `rocco:${ws.id}:launch:${id}`));
    const rec = { id, at: new Date().toISOString(), account: account.id, sku, asin: p.asin, by, budget: plan.budget, keywords: plan.keywords.map((k) => k.keyword), campaignIds: r.campaignIds, status: r.status === "applied" ? ("applied" as const) : ("failed" as const), done: r.done, reason: r.reason, checkAt: new Date(Date.now() + 14 * 86_400_000).toISOString() };
    if (r.campaignIds.length) { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), launches: [...(ws.amazon?.launches ?? []), rec].slice(-100) }; await save(); }
    return NextResponse.json({ ok: r.status === "applied", launch: rec, error: r.status === "applied" ? undefined : r.reason });
  }
  if (b.op === "launch_pause") {
    const l = ws.amazon?.launches?.find((x) => x.id === b.launch && x.account === account.id);
    if (!l || l.status === "paused" || !l.campaignIds.length) return NextResponse.json({ ok: false, error: "Nothing to pause." }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const r = await asUndo(store, ws, () => runAction(account.id, "AMAZON_ADS_CAMPAIGNS_UPDATE", { campaigns: l.campaignIds.map((campaignId) => ({ campaignId, state: "PAUSED" })) }, { idempotencyKey: `rocco:${ws.id}:launchpause:${l.id}` })).catch((e) => ({ ok: false, error: String(e) }));
    if (r.ok) { l.status = "paused"; await save(); }
    return NextResponse.json({ ok: r.ok, error: r.ok ? undefined : "Amazon didn't take the pause. Pause the two campaigns in the Ads console." });
  }

  if (b.op === "aplus_draft") {
    const l = (await fetchListings(account.id, [sku])).listings[0];
    if (!l) return NextResponse.json({ ok: false, error: "Couldn't read the listing from Amazon." });
    if (!(await spend(store, ws, "ask", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.ask }, { status: 429 });
    const d = await draftAplus(l, terms);
    return d ? NextResponse.json({ ok: true, draft: d, problems: aplusProblems(d) }) : NextResponse.json({ ok: false, error: "Rocco couldn't write a clean draft from this listing. Add a few more bullets and try again." });
  }

  if (b.op === "aplus_submit") {
    const asin = String(b.asin ?? "");
    const d = b.draft;
    if (!d || !/^[A-Z0-9]{10}$/.test(asin)) return NextResponse.json({ ok: false, error: "Missing the draft or ASIN." }, { status: 400 });
    if (!canAplus(account.country)) return NextResponse.json({ ok: false, error: "A+ drafts are English-language stores only for now." }, { status: 400 });
    if ((await hasAplus(account.id, asin)) === true) return NextResponse.json({ ok: false, error: "This product already has A+ content. Rocco won't replace it." });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const res = await asPerson(store, ws, () => submitAplus(account.id, account.country, asin, d, `rocco:${ws.id}:aplus:${asin}:${new Date().toISOString().slice(0, 10)}`));
    const rec = newAplus({ account: account.id, asin, sku, by, draft: d, status: res.ok ? "submitted" : "failed", contentKey: res.contentKey, error: res.error });
    ws.amazon = { ...(ws.amazon ?? { accounts: [] }), aplus: [...(ws.amazon?.aplus ?? []), rec].slice(-100) };
    await save();
    trackServer(ws.id, "aplus_submitted", { ok: res.ok });
    return NextResponse.json({ ok: res.ok, error: res.error, record: rec });
  }

  return NextResponse.json({ ok: false, error: "Unknown request." }, { status: 400 });
}
