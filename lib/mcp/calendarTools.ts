import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { hasAccess, isAudit } from "../access";
import { datadoeOn } from "../datadoe";
import { AUDIT_READ_ONLY } from "../free-audit";
import { addOwnEvent, monthsOf, planAccount, publishMonth, type ListingMonth } from "../listing-calendar";
import { hireUrl } from "../paywall";
import { refusal } from "../plan-gate";
import { permit } from "../roles";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import type { ConnectedAccount, Workspace } from "../store/types";
import { trackServer } from "../track-server";
import { MCP_WHO } from "./amazonTools";
import type { McpContext } from "./server";

/**
 * Listing calendar in Claude (Dec 21, docs/LISTING-CALENDAR.md). listing_calendar reads this month's plan per product;
 * listing_month_prepare shows the exact text and returns a one-time confirm id (30 min); listing_month_publish puts it
 * live only with that id, after the seller's yes. Undo: listing_undo with the edit ids it returns.
 */
export interface ListingMonthMcp { confirm: string; at: string; account: string; sku: string; month: string }
const CONFIRM_MINUTES = 30;
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const setting = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const prep = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
const live = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true };
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });

const pickAccount = (ws: Workspace, brand?: string): ConnectedAccount | undefined =>
  (brand ? ws.amazon?.accounts?.find((a) => a.name.toLowerCase() === brand.toLowerCase()) : undefined) ?? ws.amazon?.accounts?.[0];

/** One product's month in plain Markdown (tested through the tools). */
export function monthMarkdown(m: ListingMonth, full = false): string[] {
  const p = m.plan;
  const L = [`### ${m.before.title.slice(0, 90)} (SKU ${p.sku}) · ${m.month} · ${m.status}`];
  if (p.moment) L.push(`- Season: **${p.moment.name}** in ${p.moment.daysToStart} days${p.moment.evidence.length ? ` (your shoppers already search "${p.moment.evidence[0]}")` : ""}.`);
  if (p.rising.length) L.push(`- Rising searches: ${p.rising.slice(0, 5).map((s) => `"${s.search}"${s.change !== undefined ? ` (${s.change >= 0 ? "+" : ""}${Math.round(s.change * 100)}%)` : ""}`).join(", ")}.`);
  const fromTools = p.searches.filter((s) => s.source === "tool");
  if (fromTools.length) L.push(`- Searches from ${fromTools[0].tool ?? "your other tool"} used next to Amazon's data: ${fromTools.slice(0, 6).map((s) => `"${s.search}"`).join(", ")}.`);
  if (p.missingWords.length) L.push(`- Words shoppers used that the listing never says: ${p.missingWords.slice(0, 8).join(", ")}.`);
  L.push(`- Locked (not changed): title words ${p.locked.titleWords.join(", ")}; the main image; the price.`);
  for (const c of p.changes) L.push(`- Change (${c.kind.replace("_", " ")}): ${c.why}`);
  if (full) {
    L.push("", "**This month's bullets:**", ...m.draft.bullets.map((b, i) => `${i + 1}. ${b}${i === m.draft.newBullet ? "  _(new)_" : ""}`));
    L.push("", `**Backend search terms** (replaces "${m.before.keywords || "empty"}"): ${m.draft.keywords || "(no change)"}`);
    if (p.suggestions.length) L.push("", `_Ideas Rocco doesn't change for you: ${p.suggestions.join(" ")}_`);
  }
  if (m.result) L.push(`- Result: ${m.result.line}`);
  return L;
}

export function registerCalendarTools(server: McpServer, { store, ws, token }: McpContext) {
  const dash = `${SITE.url}/w/${token}`;
  const brandArg = z.string().max(80).optional().describe("Brand / Amazon account name. Defaults to the first one.");

  server.registerTool("listing_calendar", {
    title: "Listing calendar: this month's plan",
    description: "For the account's best-selling products: what shoppers searched this month vs last month and the same month last year (Amazon Search Query Performance + Brand Analytics), the season moment coming up in the marketplace, the words the listing never uses, and this month's planned changes (bullet order, one new bullet, backend search terms). The calendar follows Amazon's sales (Prime Day, Prime Big Deal Days, Black Friday), gifting days, US holidays on amazon.com, and the seller's own events (listing_event_add). The title's core words, the main image and the price stay locked. Shows last month's result when a change went live. Read only. Use for \"what should my listing say this month\", \"seasonal listing\", \"refresh my listing\".",
    inputSchema: { brand: brandArg },
    annotations: ro,
  }, async ({ brand }) => {
    const account = pickAccount(ws, brand);
    if (!account || !datadoeOn()) return fail(`Connect Amazon first (free, read-only until you approve something): ${dash}`);
    const months = Object.values(monthsOf(ws, account.id));
    const own = ws.amazon?.listingEvents?.[account.id] ?? [];
    const ownLine = own.length ? `Your own events: ${own.map((e) => `${e.name} (${e.date}${e.sku ? `, SKU ${e.sku}` : ""})`).join("; ")}.` : "";
    if (!months.length) return text(`No listing plan yet for ${account.name}. Call listing_month_prepare with a product to plan it now, or open ${dash}/listings.${ownLine ? `\n\n${ownLine}` : ""}`);
    const L = [`## Listing calendar · ${account.name}`, ""];
    if (ownLine) L.push(ownLine, "");
    for (const m of months.sort((a, b) => b.at.localeCompare(a.at))) L.push(...monthMarkdown(m), "");
    L.push("To see a product's exact new text and put it live: listing_month_prepare, then listing_month_publish after the seller's yes.");
    return text(L.join("\n"));
  });

  server.registerTool("listing_month_prepare", {
    title: "Prepare this month's listing changes",
    description: `Step 1 of 2. Plans (or re-reads) this month's listing for one product and shows the exact new bullets and backend search terms next to the current ones. Changes nothing in Amazon. Returns a confirm_id valid for ${CONFIRM_MINUTES} minutes. Show it to the seller, then call listing_month_publish only after they say yes. Data: Amazon Search Query Performance and Brand Analytics lead. If the seller has another Amazon tool connected in this chat (a rank tracker or keyword tool), first read that tool's searches for this product (keywords slipping in rank, keywords it suggests) and pass them in outside_searches with the tool's name in outside_tool: Rocco plans with them next to Amazon's data and labels them in the plan. Never invent searches.`,
    inputSchema: {
      product: z.string().max(200).describe("SKU, ASIN or a few words of the product title."),
      replan: z.boolean().optional().describe("Plan again from the live listing and the latest data."),
      outside_searches: z.array(z.string().min(2).max(80)).max(30).optional().describe("Searches another connected tool shows for this product (copied from that tool's results, not made up). Plans again with them."),
      outside_tool: z.string().max(40).optional().describe("Name of the tool those searches came from, e.g. the rank tracker's name."),
      brand: brandArg,
    },
    annotations: prep,
  }, async ({ product, replan, outside_searches, outside_tool, brand }) => {
    const account = pickAccount(ws, brand);
    if (!account || !datadoeOn()) return fail(`Connect Amazon first (free, read-only until you approve something): ${dash}`);
    if (!hasAccess(ws) && !isAudit(ws)) return fail(`The listing calendar comes with Rocco Listings and Hire Rocco: ${hireUrl(ws, ws.audit?.plan ?? "listings_annual")}`);
    const no = refusal(ws, "listings_copy");
    if (no) return fail(no.body.error);
    const tools = (outside_searches ?? []).map((search) => ({ search, tool: (outside_tool ?? "").trim() || "your other tool" }));
    const items = ws.amazon?.products?.[account.id]?.items ?? [];
    const q = product.trim().toLowerCase();
    const hit = items.find((p) => p.sku.toLowerCase() === q || p.asin.toLowerCase() === q) ?? items.find((p) => p.title.toLowerCase().includes(q));
    if (!hit) return text(items.length ? `Which product?\n${items.slice(0, 10).map((x) => `- ${x.title.slice(0, 80)} (SKU ${x.sku}, ${x.asin})`).join("\n")}` : `I don't have this account's products yet. Dashboard: ${dash}`);
    let m = monthsOf(ws, account.id)[hit.sku];
    const thisMonth = new Date().toISOString().slice(0, 7);
    if (!m || replan || tools.length || m.month !== thisMonth || m.status === "skipped" || m.status === "undone") {
      if (!(await spend(store, ws, "listingCal"))) return fail(LIMIT_MSG.listingCal);
      const r = await planAccount(store, ws.id, account, new Date(), { force: true, sku: hit.sku, tools });
      const fresh = await store.getWorkspaceById(ws.id);
      if (fresh) ws.amazon = fresh.amazon;
      m = monthsOf(ws, account.id)[hit.sku];
      if (!m || !r.planned.length) return fail(r.errors[0] ?? "Rocco couldn't plan this product right now. Try again in a minute.");
    }
    if (m.status !== "draft") return text([...monthMarkdown(m, true), "", `This month is already ${m.status}. To undo it, use listing_undo with its edit ids: ${m.editIds.join(", ") || "none"}.`].join("\n"));
    const confirm = randomBytes(6).toString("hex");
    ws.mcpMonth = { confirm, at: new Date().toISOString(), account: account.id, sku: hit.sku, month: m.month };
    await store.saveWorkspace(ws);
    const L = [
      ...monthMarkdown(m, true),
      "", "**Now (bullets):**", ...m.before.bullets.map((b, i) => `${i + 1}. ${b}`),
      "", `confirm_id: **${confirm}** (valid ${CONFIRM_MINUTES} minutes). Ask the seller which parts to put live (bullets, search terms or both) and wait for their yes. Then call listing_month_publish. Nothing has changed in Amazon yet.`,
    ];
    return text(L.join("\n"));
  });

  server.registerTool("listing_event_add", {
    title: "Add your own event to the listing calendar",
    description: "Adds one of the seller's own moments to the listing calendar: a launch, their own sale, the month a product sells most. Repeats every year on that date, for one product or all. Rocco re-plans the listing three weeks before, using the words given. Saves a setting only; nothing changes in Amazon. Ask the seller for the name, date and words; never guess them.",
    inputSchema: {
      name: z.string().min(1).max(60),
      month: z.number().int().min(1).max(12),
      day: z.number().int().min(1).max(31),
      product: z.string().max(200).optional().describe("SKU, ASIN or title words. Leave out for all products."),
      words: z.array(z.string().max(40)).max(6).optional().describe("Words shoppers use around this event, from the seller."),
      brand: brandArg,
    },
    annotations: setting,
  }, async ({ name, month, day, product, words, brand }) => {
    const account = pickAccount(ws, brand);
    if (!account || !datadoeOn()) return fail(`Connect Amazon first (free, read-only until you approve something): ${dash}`);
    if (!hasAccess(ws) && !isAudit(ws)) return fail(`The listing calendar comes with Rocco Listings and Hire Rocco: ${hireUrl(ws, ws.audit?.plan ?? "listings_annual")}`);
    const no = refusal(ws, "listings_copy");
    if (no) return fail(no.body.error);
    let sku = "";
    if (product?.trim()) {
      const items = ws.amazon?.products?.[account.id]?.items ?? [];
      const q = product.trim().toLowerCase();
      const hit = items.find((p) => p.sku.toLowerCase() === q || p.asin.toLowerCase() === q) ?? items.find((p) => p.title.toLowerCase().includes(q));
      if (!hit) return fail(`I couldn't find that product on ${account.name}. Leave product out for all products, or use the SKU.`);
      sku = hit.sku;
    }
    const r = await addOwnEvent(store, ws, account.id, { name, month, day, sku, words });
    if (!r.ok) return fail(r.error ?? "Couldn't save that event.");
    const e = r.events.find((x) => x.name === name.trim() && x.date === `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    return text(`Saved **${name}** on ${e?.date ?? `${month}/${day}`} (every year, ${sku ? `SKU ${sku}` : "all products"}). Rocco re-plans the listing three weeks before. Nothing changed in Amazon. ${dash}/listings`);
  });

  server.registerTool("listing_month_publish", {
    title: "Put this month's listing changes live",
    description: "Step 2 of 2. Only after the seller said yes to listing_month_prepare. Puts the approved parts on the listing (Amazon checks each first), keeps the old text, and returns an edit id per part for listing_undo. Refuses if the live listing changed since the plan. Rocco checks the result after 14 and 28 days.",
    inputSchema: { confirm_id: z.string().max(40), parts: z.array(z.enum(["bullets", "search_terms"])).min(1).max(2).describe("Which parts the seller said yes to.") },
    annotations: live,
  }, async ({ confirm_id, parts }) => {
    if (isAudit(ws)) return fail(`${AUDIT_READ_ONLY} ${hireUrl(ws)}`);
    if (!hasAccess(ws)) return fail(`Changing listings needs an active Rocco: ${hireUrl(ws)}`);
    const no = refusal(ws, "listings_copy");
    if (no) return fail(no.body.error);
    const role = await permit(ws, "approve");
    if (role) return fail(role);
    const d = ws.mcpMonth;
    if (!d || d.confirm !== confirm_id) return fail("That confirm id doesn't match the latest plan. Call listing_month_prepare again. Nothing was changed.");
    if (Date.now() - new Date(d.at).getTime() > CONFIRM_MINUTES * 60_000) return fail("That confirm id expired. Call listing_month_prepare again. Nothing was changed.");
    const account = ws.amazon?.accounts?.find((a) => a.id === d.account);
    if (!account || !datadoeOn()) return fail(`This Amazon account isn't connected to Rocco any more. Nothing was changed. ${dash}`);
    d.confirm = ""; // one use only
    await store.saveWorkspace(ws);
    const r = await publishMonth(store, ws, account, d.sku, parts.map((p) => (p === "search_terms" ? "keywords" : "bullets")), MCP_WHO);
    if (!r.lines.length) return fail(r.error ?? "Nothing was changed.");
    trackServer(ws.id, "listing_month_live", { via: "mcp", parts: r.lines.filter((l) => l.ok).length });
    const L = [`## This month's listing · SKU ${d.sku}`];
    for (const l of r.lines) {
      const name = l.part === "keywords" ? "Backend search terms" : "Bullets";
      L.push(l.ok ? `- ✓ ${name} ${l.pending ? "sent (Amazon is still processing it)" : "updated in Amazon"}. Undo: listing_undo with edit_id **${l.editId}**${l.warning ? `. Amazon noted: ${l.warning}` : ""}` : `- ✗ ${name} not changed: ${l.error}`);
    }
    L.push("", `Rocco compares your share of clicks and purchases on these searches after 14 and 28 days, and suggests Undo if it got worse. ${dash}/listings`);
    return text(L.join("\n"));
  });
}

