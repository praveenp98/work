import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hasAccess, isAudit } from "../access";
import { datadoeOn } from "../datadoe";
import { AUDIT_READ_ONLY } from "../free-audit";
import { copyInput, writeListingCopy } from "../listing-copy";
import { undoListingEdit, writeListingField, type CopyField } from "../listing-write";
import { fetchListings } from "../listings";
import { makeoverState } from "../makeover";
import { hireUrl } from "../paywall";
import { refusal } from "../plan-gate";
import { permit } from "../roles";
import type { TermLite } from "../rules/terms";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import type { ConnectedAccount, Workspace } from "../store/types";
import { adGroupMap, termsForProduct } from "../term-products";
import { trackServer } from "../track-server";
import { findProduct } from "./aplusTools";
import { keywordWatchOf } from "../pro-tactics";
import { keywordWatchNow } from "../datadoe-sync";
import { MCP_WHO } from "./amazonTools";
import type { McpContext } from "./server";

/**
 * Listing copy, keyword watch and usage in Claude (Dec 17, after studying DataDive's MCP). DataDive drafts copy and
 * stops; Rocco drafts it from the searches that already sell the product and, after the seller's yes, puts it in
 * Amazon with Undo. Two steps like prepare_changes: listing_copy_draft returns the draft + a one-time confirm id;
 * listing_copy_publish runs only with it.
 */
export interface ListingCopyMcp {
  confirm: string; at: string; account: string; sku: string; title: string;
  titles: string[]; bullets: string[]; searchTerms: string;
  before: { title: string; bullets: string[]; keywords: string };
}
const CONFIRM_MINUTES = 30;
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const prep = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
const live = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true };
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });
const pct = (x?: number) => (x === undefined ? "–" : `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`);
const ARROW = { up: "▲ up", down: "▼ down", steady: "■ steady", new: "• new" } as const;

const pickAccount = (ws: Workspace, brand?: string): ConnectedAccount | undefined =>
  (brand ? ws.amazon?.accounts?.find((a) => a.name.toLowerCase() === brand.toLowerCase()) : undefined) ?? ws.amazon?.accounts?.[0];

export function registerListingTools(server: McpServer, { store, ws, token }: McpContext) {
  const dash = `${SITE.url}/w/${token}`;
  const brandArg = z.string().max(80).optional().describe("Brand / Amazon account name. Defaults to the first one.");

  server.registerTool("keyword_watch", {
    title: "Keyword watch",
    description: "For the account's most important searches: is the product winning more of each search or slipping? Uses Amazon's own Search Query Performance (your share of impressions, clicks and purchases, latest week vs the weeks before) or, without it, your ads' impressions per keyword (last 14 days vs the 14 before). Each search has one next step. Amazon gives no organic rank number, so this is share, not \"rank #7\". Read only. Use for \"how are my keywords doing\", \"which keywords are slipping\", \"rank check\".",
    inputSchema: { brand: brandArg },
    annotations: ro,
  }, async ({ brand }) => {
    const account = pickAccount(ws, brand);
    if (!account) return fail(`Connect Amazon first (free, read-only until you approve something): ${dash}`);
    let kw = keywordWatchOf(ws, account.id);
    if (!kw?.view.rows.length && datadoeOn() && hasAccess(ws) && (await spend(store, ws, "sync"))) kw = await keywordWatchNow(store, ws.id, account.id).catch(() => kw);
    const w = kw?.view;
    if (!kw || !w || w.source === "none" || !w.rows.length) return text(`No keyword data yet for ${account.name}. It needs ad keywords with impressions in the last 28 days, or Search Query Performance switched on for your ASINs in DataDoe (organic share). Dashboard: ${dash}`);
    const v = { at: kw.at };
    const L = [`## Keyword watch · ${account.name}`, w.source === "sqp" ? `_Your share of each search (Amazon Search Query Performance), latest week vs the ${w.weeks && w.weeks > 1 ? `${w.weeks - 1} weeks` : "weeks"} before. Checked ${v.at.slice(0, 10)}._` : `_Your ads' impressions per keyword, last 14 days vs the 14 before (ads only; switch on Search Query Performance in DataDoe for organic share). Checked ${v.at.slice(0, 10)}._`, ""];
    for (const r of w.rows) {
      const nums = r.source === "sqp"
        ? `seen ${pct(r.imprShare)}${r.imprSharePrev !== undefined ? ` (was ${pct(r.imprSharePrev)})` : ""}, clicks ${pct(r.clickShare)}, buys ${pct(r.buyShare)}${r.volume ? `, ${r.volume.toLocaleString()} searches` : ""}${r.ad ? `; ads ${r.ad.clicks} clicks, ${r.ad.orders} orders` : ""}`
        : `${r.ad?.impressions.toLocaleString()} ad impressions${r.ad?.impressionsPrev ? ` (was ${r.ad.impressionsPrev.toLocaleString()})` : ""}, ${r.ad?.clicks} clicks, ${r.ad?.orders} orders`;
      L.push(`- **${r.search}** · ${ARROW[r.trend]} · ${nums}. ${r.next}`);
    }
    L.push("", "Fixes that change Amazon (bids, negatives, Rank campaigns) are in todays_jobs. To put a search into the title or bullets, use listing_copy_draft.");
    return text(L.join("\n"));
  });

  server.registerTool("listing_copy_draft", {
    title: "Draft a new title, bullets and search terms",
    description: `Step 1 of 2 for listing copy. Rocco reads the product's live listing and the searches that already sell it (the account's real ad data), then writes 3 title options (most searches / clearest / bold), 5 bullets and backend search terms, with Amazon's listing rules and a health-claim filter built in. Changes nothing in Amazon. Returns a confirm_id valid for ${CONFIRM_MINUTES} minutes. Show the seller the draft next to the current text, let them pick a title and edit, then call listing_copy_publish only after they say yes.`,
    inputSchema: { product: z.string().max(200).optional().describe("SKU, ASIN or a few words of the product title. Empty = list products."), note: z.string().max(600).optional().describe("Anything the seller wants (tone, facts to add, words to avoid)."), brand: brandArg },
    annotations: prep,
  }, async ({ product, note, brand }) => {
    const account = pickAccount(ws, brand);
    if (!account || !datadoeOn()) return fail(`Connect Amazon first (free, read-only until you approve something): ${dash}`);
    const no = refusal(ws, "listings_copy");
    if (no) return fail(no.body.error);
    const p = findProduct(ws, account.id, product);
    if ("list" in p) return text(p.list.length ? `Which product?\n${p.list.map((x) => `- ${x.title.slice(0, 80)} (SKU ${x.sku}, ${x.asin})`).join("\n")}` : `I don't have this account's products yet. Tell me the SKU. Dashboard: ${dash}`);
    if (!(await spend(store, ws, "imagePlans", 1))) return fail(LIMIT_MSG.imagePlans);
    const l = (await fetchListings(account.id, [p.sku])).listings[0];
    if (!l) return fail(`Amazon didn't return the listing for SKU ${p.sku}. Check the SKU, or try again in a minute.`);
    const snap = (await store.listSnapshots(ws.id, { brand: account.name, kind: "sp_search_term", limit: 1 }))[0];
    const mine = termsForProduct((snap?.extra?.terms ?? []) as TermLite[], [p.sku, l.asin ?? ""], await adGroupMap(store, ws, account.id));
    const copy = await writeListingCopy(copyInput(l, mine.terms, account.country, note ?? ""));
    if (!copy) return fail("Rocco couldn't write this one right now. Try again in a minute.");
    const confirm = randomBytes(6).toString("hex");
    ws.mcpCopy = { confirm, at: new Date().toISOString(), account: account.id, sku: p.sku, title: l.title, titles: copy.titles.map((t) => t.text), bullets: copy.bullets, searchTerms: copy.searchTerms, before: { title: l.title, bullets: l.bullets, keywords: l.keywords } };
    await store.saveWorkspace(ws);
    trackServer(ws.id, "listing_copy_written", { via: "mcp" });
    const L = [
      `## New copy for ${l.title.slice(0, 80)} (SKU ${p.sku})`,
      mine.terms.some((t) => t.o > 0) ? `_Written from the searches that sell it: ${copy.searches.slice(0, 6).join(" · ")}_` : "_No ad searches sold this product in the last 30 days, so this is written from the listing itself._",
      "", "**Now (title):** " + l.title,
      "", "**Title options:**", ...copy.titles.map((t, i) => `${i + 1}. (${t.style === "search" ? "most searches" : t.style === "clear" ? "clearest" : "bold"}, ${t.text.length} chars) ${t.text}`),
      "", "**Bullets:**", ...copy.bullets.map((b) => `- ${b}`),
      "", `**Backend search terms** (replaces "${l.keywords || "empty"}"): ${copy.searchTerms || "(none suggested)"}`,
      ...(copy.missing.length ? ["", `_To make it stronger, ask the seller: ${copy.missing.join(" ")}_`] : []),
      "", `confirm_id: **${confirm}** (valid ${CONFIRM_MINUTES} minutes). Ask the seller which title (1–3 or their own text), whether to change the bullets and the search terms, and wait for their yes. Then call listing_copy_publish. Nothing has changed in Amazon yet.`,
    ];
    return text(L.join("\n"));
  });

  server.registerTool("listing_copy_publish", {
    title: "Put the approved copy on the listing",
    description: "Step 2 of 2. Only after the seller said yes to the draft from listing_copy_draft. Changes the title, bullets and/or backend search terms in Amazon (Amazon checks each first), saves the old text, and returns an edit id per part for listing_undo. Pass title_choice (1–3) or title_text (the seller's edited title); pass bullets_text only if the seller edited the bullets.",
    inputSchema: {
      confirm_id: z.string().max(40),
      parts: z.array(z.enum(["title", "bullets", "search_terms"])).min(1).max(3).describe("Which parts the seller said yes to."),
      title_choice: z.number().int().min(1).max(3).optional(),
      title_text: z.string().max(200).optional(),
      bullets_text: z.array(z.string().max(500)).max(10).optional(),
      search_terms_text: z.string().max(300).optional(),
    },
    annotations: live,
  }, async ({ confirm_id, parts, title_choice, title_text, bullets_text, search_terms_text }) => {
    if (isAudit(ws)) return fail(`${AUDIT_READ_ONLY} ${hireUrl(ws)}`);
    if (!hasAccess(ws)) return fail(`Changing listings needs an active Rocco: ${hireUrl(ws)}`);
    const no = refusal(ws, "listings_copy") ?? null;
    if (no) return fail(no.body.error);
    const role = await permit(ws, "approve");
    if (role) return fail(role);
    const d = ws.mcpCopy;
    if (!d || d.confirm !== confirm_id) return fail("That confirm id doesn't match the latest draft. Call listing_copy_draft again. Nothing was changed.");
    if (Date.now() - new Date(d.at).getTime() > CONFIRM_MINUTES * 60_000) return fail("That draft's confirm id expired. Call listing_copy_draft again. Nothing was changed.");
    const account = ws.amazon?.accounts?.find((a) => a.id === d.account);
    if (!account || !datadoeOn()) return fail(`This Amazon account isn't connected to Rocco any more. Nothing was changed. ${dash}`);
    d.confirm = ""; // one use only
    const cur = (await fetchListings(account.id, [d.sku])).listings[0];
    if (!cur) return fail("Couldn't read the listing from Amazon right now, so nothing was changed. Try again in a minute.");
    const want: [CopyField, unknown][] = [];
    if (parts.includes("title")) want.push(["title", title_text?.trim() || d.titles[(title_choice ?? 1) - 1] || d.titles[0]]);
    if (parts.includes("bullets")) want.push(["bullets", bullets_text?.length ? bullets_text : d.bullets]);
    if (parts.includes("search_terms")) want.push(["keywords", search_terms_text?.trim() || d.searchTerms]);
    const L = [`## Listing changes · SKU ${d.sku}`];
    for (const [field, value] of want) {
      const r = await writeListingField(store, ws, account, d.sku, field, value, MCP_WHO, cur);
      const name = field === "keywords" ? "Backend search terms" : field === "title" ? "Title" : "Bullets";
      L.push(r.ok ? `- ✓ ${name} ${r.edit?.status === "pending" ? "sent (Amazon is still processing it)" : "updated in Amazon"}. Undo: listing_undo with edit_id **${r.edit?.id}**${r.warnings?.length ? `. Amazon noted: ${r.warnings[0]}` : ""}` : `- ✗ ${name} not changed: ${r.error}`);
    }
    await store.saveWorkspace(ws);
    trackServer(ws.id, "listing_edit", { via: "mcp", parts: parts.length });
    L.push("", "Amazon can take up to a few hours to show the new text. Rocco keeps the old version; give it two weeks before judging a title change.");
    return text(L.join("\n"));
  });

  server.registerTool("listing_undo", {
    title: "Undo a listing change",
    description: "Puts back the old title, bullets or backend search terms for one edit_id from listing_copy_publish (or from the Products page). Changes Amazon. Only when the seller asks.",
    inputSchema: { edit_id: z.string().max(60), brand: brandArg },
    annotations: live,
  }, async ({ edit_id, brand }) => {
    if (!hasAccess(ws)) return fail(`Changing listings needs an active Rocco: ${hireUrl(ws)}`);
    const role = await permit(ws, "approve");
    if (role) return fail(role);
    const e = ws.amazon?.listingEdits?.find((x) => x.id === edit_id);
    const account = ws.amazon?.accounts?.find((a) => a.id === e?.account) ?? pickAccount(ws, brand);
    if (!account || !datadoeOn()) return fail("Amazon isn't connected to Rocco. Nothing was changed.");
    const r = await undoListingEdit(store, ws, account, edit_id);
    return r.ok ? text(`↩ Put back the old ${e?.field === "keywords" ? "search terms" : e?.field ?? "text"} on SKU ${e?.sku}. Amazon can take a few hours to show it.`) : fail(r.error ?? "Couldn't undo it.");
  });

  server.registerTool("rocco_usage", {
    title: "What's left on the plan",
    description: "Listing makeovers left (images + A+), today's safety limits, and the plan. Read only.",
    inputSchema: {},
    annotations: ro,
  }, async () => {
    const m = makeoverState(ws, hasAccess(ws));
    const L = [
      `## Rocco usage`,
      `- Plan: ${isAudit(ws) ? "free first look (read only)" : hasAccess(ws) ? (ws.tier === "agency" ? `Rocco Agency (${ws.seats ?? 0} accounts)` : ws.tier === "reseller" ? "Rocco Reseller" : "Hire Rocco") : "no active plan"}`,
      `- Listing makeovers (images and A+ for one product): ${m.left} of ${m.total} left${m.left === 0 ? ` · another listing is $19` : ""}`,
      `- Accounts connected: ${(ws.amazon?.accounts ?? []).map((a) => a.name).join(", ") || "none yet"}`,
      `- Daily safety limits: up to 300 Amazon changes and 10 image or copy plans a day.`,
      `_Dashboard: ${dash}_`,
    ];
    return text(L.join("\n"));
  });
}
