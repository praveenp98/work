import { asPerson, asUndo } from "@/lib/amazon/approve";
import { launchBids } from "@/lib/launch-kit";
import { NextResponse } from "next/server";
import { refusal } from "@/lib/plan-gate";
import { hasAccess, isAudit } from "@/lib/access";
import { AUDIT_READ_ONLY } from "@/lib/free-audit";
import { aplusProblems, canAplus, draftAplus, hasAplus, newAplus, submitAplus, type AplusDraft } from "@/lib/aplus";
import { currencyOf } from "@/lib/currency";
import { datadoeOn, missingCogs, runAction, upsertCogs } from "@/lib/datadoe";
import { LAUNCH, launchProduct, planLaunch, suggestKeywords } from "@/lib/launch";
import { candidatesFromTerms, COMP, compare, createCompetitorCampaign, mergeCandidates, parseAsins, rank, shopperPrice, type CompRecord } from "@/lib/competitor-targets";
import { competitive } from "@/lib/reseller-amazon";
import { randomUUID } from "node:crypto";
import { allow } from "@/lib/human";
import { adGroupMap, termsForProduct } from "@/lib/term-products";
import { attributeBody, fetchListings, isSuppressed, keywordPlan, newEdit, verifiedWrite, type Listing } from "@/lib/listings";
import { cogsRows } from "@/lib/profit";
import { undoListingEdit, writeListingField } from "@/lib/listing-write";
import { copyInput, writeListingCopy } from "@/lib/listing-copy";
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
 *  { t, account, op: "write_copy", sku, value? }                         Rocco drafts title + bullets + backend terms from selling searches
 *  { t, account, op: "undo", edit }                                      put the old value back
 *  { t, account, op: "aplus_draft", sku } · { op: "aplus_submit", sku, asin, draft }
 *  { t, account, op: "launch_plan", sku } · { op: "launch", sku, budget, keywords } · { op: "launch_pause", launch }
 *     Launch ads for a product with no ads (lib/launch.ts): Amazon's suggested keywords + bids, one tap, pause = undo.
 *  { t, account, op: "comp_check", sku, asins? } · { op: "comp_target", sku, targets: [{asin, bid}], budget } · { op: "comp_pause", launch }
 *     Competitors to target (lib/competitors.ts): price check vs competitor pages, product-targeting campaign, pause = undo.
 */
export const maxDuration = 300;

type Body = { t?: string; account?: string; op?: string; sku?: string; asin?: string; value?: unknown; items?: unknown; productType?: string; attribute?: string; edit?: string; draft?: AplusDraft; budget?: unknown; keywords?: unknown; launch?: string; asins?: unknown; targets?: unknown };

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body;
  const store = getStore();
  const ws = store && b.t ? await loadWorkspace(store, b.t) : null;
  if (!store || !ws) return NextResponse.json({ ok: false }, { status: 400 });
  // The free first look reads (listing plan, missing costs, a launch plan); every write opens the hire sheet (402).
  if (!hasAccess(ws) && !(isAudit(ws) && ["listing", "missing", "launch_plan", "write_copy"].includes(String(b.op)))) return NextResponse.json(isAudit(ws) ? { ok: false, audit: true, error: AUDIT_READ_ONLY } : { ok: false, error: "Hire Rocco to work on your listings." }, { status: 402 });
  // Rocco Reseller: profit per product and product costs stay; listing edits and A+ are Hire Rocco (lib/plan-gate.ts).
  { const no = b.op === "cogs" || b.op === "missing" ? null : refusal(ws, String(b.op).startsWith("launch") || String(b.op).startsWith("comp_") ? "ads" : String(b.op).startsWith("aplus") ? "aplus" : "listings_copy"); if (no) return NextResponse.json(no.body, { status: no.status }); }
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

  if (b.op === "write_copy") {
    // Rocco rewrites the title, bullets and backend terms from the searches that already sell it (Dec 17). Draft only:
    // the seller edits and saves each part with the normal verified write below (Undo kept).
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!(await spend(store, ws, "imagePlans", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.imagePlans }, { status: 429 });
    const l = (await fetchListings(account.id, [sku])).listings[0];
    if (!l) return NextResponse.json({ ok: false, error: "Amazon didn't return this listing right now. Try again in a minute." });
    const mine = termsForProduct(terms, [sku, l.asin ?? ""], await adGroupMap(store, ws, account.id));
    const copy = await writeListingCopy(copyInput(l, mine.terms, account.country, String(b.value ?? "")));
    if (!copy) return NextResponse.json({ ok: false, error: "Rocco couldn't write this one right now. Try again in a minute." });
    trackServer(ws.id, "listing_copy_written", { titles: copy.titles.length, connected: true });
    return NextResponse.json({ ok: true, copy });
  }

  if (b.op === "attribute") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const cur = (await fetchListings(account.id, [sku])).listings[0] as Listing | undefined;
    if (!cur) return NextResponse.json({ ok: false, error: "Couldn't read the listing from Amazon right now, so nothing was changed." });
    const attr = String(b.attribute ?? "").slice(0, 64), value = String(b.value ?? "").trim().slice(0, 1000);
    if (!attr || !value || !(b.productType || cur.productType)) return NextResponse.json({ ok: false, error: "Fill in the value Amazon asked for." }, { status: 400 });
    const write = attributeBody(sku, String(b.productType || cur.productType), account.country, attr, value);
    const key = `rocco:${ws.id}:list:${sku}:attribute:${value.length}:${Date.now().toString(36)}`;
    const res = await asPerson(store, ws, () => verifiedWrite(account.id, write, key));
    const edit = newEdit({ account: account.id, sku, asin: cur.asin, by, field: "attribute", attribute: attr, productType: cur.productType, before: "", after: value, status: res.ok ? (res.pending ? "pending" : "applied") : "failed", actionId: res.actionId, error: res.error });
    if (res.ok) { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), listingEdits: [...(ws.amazon?.listingEdits ?? []), edit].slice(-300) }; await save(); }
    trackServer(ws.id, "listing_edit", { field: "attribute", ok: res.ok });
    return NextResponse.json({ ok: res.ok, edit, warnings: res.warnings, error: res.error });
  }

  if (b.op === "keywords" || b.op === "title" || b.op === "bullets") {
    if (!sku) return NextResponse.json({ ok: false, error: "Which product?" }, { status: 400 });
    const r = await writeListingField(store, ws, account, sku, b.op, b.value, by);
    trackServer(ws.id, "listing_edit", { field: b.op, ok: r.ok });
    return NextResponse.json({ ok: r.ok, edit: r.edit, warnings: r.warnings, error: r.error }, { status: r.status ?? 200 });
  }

  if (b.op === "undo") {
    const r = await undoListingEdit(store, ws, account, String(b.edit ?? ""));
    return NextResponse.json({ ok: r.ok, error: r.error }, { status: r.status ?? 200 });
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
    // The bid ceiling from the product's own price (sales ÷ units) and break-even ACoS (lib/launch-kit.ts launchBids).
    const unitPrice = p.units > 0 ? p.sales / p.units : undefined;
    const lb = unitPrice ? launchBids({ price: unitPrice, margin: p.breakevenAcos ?? undefined }) : undefined;
    const cap = lb ? { exact: lb.ceiling, broad: lb.broad, auto: lb.auto } : undefined;
    if (b.op === "launch_plan") return NextResponse.json({ ok: true, plan: planLaunch({ sku, asin: p.asin, title: p.title }, sug.keywords, LAUNCH.budget, cap), breakevenAcos: p.breakevenAcos, ceiling: lb?.ceiling });
    // Keep only keywords Amazon suggested (the seller can untick, never add made-up ones or change bids blind).
    const picked = new Set((Array.isArray(b.keywords) ? b.keywords : []).map((k) => String(k).toLowerCase()));
    const plan = planLaunch({ sku, asin: p.asin, title: p.title }, sug.keywords.filter((k) => picked.has(k.keyword)), Number(b.budget) || LAUNCH.budget, cap);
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

  // ---- competitors to target (lib/competitors.ts): price only for now ----
  if (b.op === "comp_check" || b.op === "comp_target") {
    const p = ws.amazon?.products?.[account.id]?.items.find((x) => x.sku === sku);
    if (!sku || !p?.asin) return NextResponse.json({ ok: false, error: "Which product? (It needs an ASIN in the profit data.)" }, { status: 400 });
    if (account.ads === false) return NextResponse.json({ ok: false, error: "Connect your Amazon Ads account first (Connect page)." }, { status: 400 });
    const own = new Set((ws.amazon?.products?.[account.id]?.items ?? []).map((x) => x.asin?.toUpperCase()).filter(Boolean) as string[]);
    if (b.op === "comp_check") {
      const mine = termsForProduct(terms, [sku, p.asin], await adGroupMap(store, ws, account.id));
      const pasted = parseAsins(String(b.asins ?? ""), own);
      const cands = mergeCandidates(candidatesFromTerms(mine.terms, own), pasted);
      if (!cands.length) return NextResponse.json({ ok: true, ours: null, list: [], linked: mine.linked, note: "No competitor pages in your ad data for this product yet. Paste the ASINs of the top sellers in your category to compare." });
      if (!(await spend(store, ws, "competitorChecks", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.competitorChecks }, { status: 429 });
      const cs = await competitive(account.id, [p.asin, ...cands.map((c) => c.asin)]);
      if (!cs.ok) return NextResponse.json({ ok: false, error: cs.error });
      const sym = currencyOf(account.country).symbol;
      const clicks = mine.terms.reduce((t, x) => t + x.c, 0), cost = mine.terms.reduce((t, x) => t + x.s, 0);
      const avgCpc = clicks >= 10 ? cost / clicks : null;
      const ours = shopperPrice(cs.map.get(p.asin));
      const list = rank(cands.map((c) => compare(ours, c, shopperPrice(cs.map.get(c.asin)), sym, avgCpc)));
      trackServer(ws.id, "competitors_checked", { candidates: list.length, beat: list.filter((x) => x.beat).length, pasted: pasted.length });
      return NextResponse.json({ ok: true, ours, list, linked: mine.linked });
    }
    // comp_target: only ASINs the seller ticked, with bids inside Rocco's caps. The tap is the approval.
    const targets = (Array.isArray(b.targets) ? b.targets : []).map((x) => x as { asin?: unknown; bid?: unknown; why?: unknown })
      .map((x) => ({ asin: String(x.asin ?? "").toUpperCase(), bid: Math.round(Math.min(COMP.bid.max, Math.max(COMP.bid.min, Number(x.bid) || COMP.bid.fallback)) * 100) / 100, why: String(x.why ?? "").slice(0, 160) }))
      .filter((x, i, a) => /^[A-Z0-9]{10}$/.test(x.asin) && !own.has(x.asin) && a.findIndex((y) => y.asin === x.asin) === i).slice(0, COMP.maxCheck);
    if (!targets.length) return NextResponse.json({ ok: false, error: "Tick at least one competitor page." }, { status: 400 });
    const budget = Math.round(Math.min(COMP.budget.max, Math.max(COMP.budget.min, Number(b.budget) || COMP.budget.start)));
    if (!(await spend(store, ws, "campaigns", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.campaigns }, { status: 429 });
    const id = randomUUID();
    trackServer(ws.id, "job_approved", { kind: "competitors", mode: "create", changes: targets.length });
    const r = await asPerson(store, ws, () => createCompetitorCampaign({ id: account.id, country: account.country }, { sku, title: p.title }, targets, budget, `rocco:${ws.id}:comp:${id}`));
    const rec: CompRecord = { id, at: new Date().toISOString(), account: account.id, sku, asin: p.asin, by, budget, targets, campaignIds: r.campaignIds, status: r.status === "applied" ? "applied" : "failed", done: r.done, reason: r.reason, checkAt: new Date(Date.now() + 14 * 86_400_000).toISOString() };
    if (r.campaignIds.length) { ws.amazon = { ...(ws.amazon ?? { accounts: [] }), competitorCampaigns: [...(ws.amazon?.competitorCampaigns ?? []), rec].slice(-100) }; await save(); }
    return NextResponse.json({ ok: r.status === "applied", made: rec, error: r.status === "applied" ? undefined : r.reason });
  }
  if (b.op === "comp_pause") {
    const l = ws.amazon?.competitorCampaigns?.find((x) => x.id === b.launch && x.account === account.id);
    if (!l || l.status === "paused" || !l.campaignIds.length) return NextResponse.json({ ok: false, error: "Nothing to pause." }, { status: 400 });
    if (!(await spend(store, ws, "writes", 1))) return NextResponse.json({ ok: false, error: LIMIT_MSG.writes }, { status: 429 });
    const r = await asUndo(store, ws, () => runAction(account.id, "AMAZON_ADS_CAMPAIGNS_UPDATE", { campaigns: l.campaignIds.map((campaignId) => ({ campaignId, state: "PAUSED" })) }, { idempotencyKey: `rocco:${ws.id}:comppause:${l.id}` })).catch((e) => ({ ok: false, error: String(e) }));
    if (r.ok) { l.status = "paused"; await save(); }
    return NextResponse.json({ ok: r.ok, error: r.ok ? undefined : "Amazon didn't take the pause. Pause the campaign in the Ads console." });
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
