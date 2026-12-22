import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { hasAccess, isAudit } from "../access";
import { aiReadyDue, aiShoppingCheck, type AiReady } from "../ai-ready";
import { aiCheckProduct } from "../ai-ready-account";
import { asinFromLink, readAmazonPage } from "../amazon-page";
import { brainOn } from "../brain";
import { datadoeOn } from "../datadoe";
import { LIMIT_MSG, spend } from "../security";
import { SITE } from "../site";
import type { ConnectedAccount, Workspace } from "../store/types";
import { trackServer } from "../track-server";
import { findProduct } from "./aplusTools";
import type { McpContext } from "./server";

/**
 * AI shopping check in Claude (Dec 21, docs/AI-SHOPPING-CHECK.md). Read only: does the listing answer the 20 questions
 * shoppers ask AI shopping assistants about this kind of product? A connected product uses its live listing and the
 * searches its shoppers typed (Search Query Performance); any other product link uses the one public page. A saved
 * check under 30 days old is returned without a new Claude call. Changes nothing in Amazon.
 */
const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: true };
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ isError: true, content: [{ type: "text" as const, text: t }] });
const LABEL = { answered: "✅ answered", half: "🟡 partly", missing: "⬜ not answered" } as const;

const pickAccount = (ws: Workspace, brand?: string): ConnectedAccount | undefined =>
  (brand ? ws.amazon?.accounts?.find((a) => a.name.toLowerCase() === brand.toLowerCase()) : undefined) ?? ws.amazon?.accounts?.[0];

/** The check as Markdown for the chat. */
export function aiReadyMarkdown(r: AiReady, dash?: string): string {
  const L = [
    `## AI shopping check · ${r.title.slice(0, 90)}`,
    `**Answers ${r.score.answered} of ${r.score.total}** questions shoppers ask AI shopping assistants about this product (${r.score.half} partly, ${r.score.missing} not answered).${r.searches ? ` ${r.searches} questions started from searches real shoppers typed.` : ""} Checked ${r.at.slice(0, 10)} from ${r.source === "account" ? "the live listing" : "the public product page"}.`,
    "",
  ];
  r.questions.forEach((q, i) => {
    const c = r.checks[i];
    L.push(`${i + 1}. ${q.q} · ${LABEL[c?.status ?? "missing"]}${c?.quote ? `: "${c.quote}"` : ""}`);
  });
  const num = (ids: string[]) => ids.map((id) => `#${r.questions.findIndex((q) => q.id === id) + 1}`).join(", ");
  if (r.fixes.bullets.length) L.push("", "### New bullets", ...r.fixes.bullets.map((b) => `- ${b.text} _(answers ${num(b.answers)})_`));
  if (r.fixes.aplus.items.length) L.push("", `### A+ module: ${r.fixes.aplus.headline}`, ...r.fixes.aplus.items.map((i) => `- **${i.q}** ${i.a}`));
  if (r.fixes.callouts.length) L.push("", "### Lines for the images", ...r.fixes.callouts.map((c) => `- ${c.text} _(answers ${num(c.answers)})_`));
  L.push("", "[fill in: …] marks a fact only the seller knows: ask them, never guess it. Rocco checks the listing's words; it can't see or promise what any AI shopping assistant shows.");
  if (r.source === "account") L.push("To put new bullets live: listing_copy_draft with a note listing the open questions, then listing_copy_publish after the seller's yes (Undo kept)." + (dash ? ` Or the AI shopping page, which also fills the empty product details AI reads: ${dash}/ai-shopping` : ""));
  return L.join("\n");
}

export function registerAiReadyTools(server: McpServer, { store, ws, token }: McpContext) {
  const dash = `${SITE.url}/w/${token}`;
  server.registerTool("ai_shopping_check", {
    title: "AI shopping check",
    description: "Does a listing answer the questions shoppers ask AI shopping assistants? Rocco writes the 20 questions shoppers ask about this kind of product (from the searches the account's own shoppers typed, when Search Query Performance is on), marks each answered / partly / not answered with the exact words from the listing, scores it out of 20 and writes fixes: new bullets, an A+ \"questions answered\" module and image lines, each tagged with the questions it answers. Works on a product in the connected account, or any Amazon product link (public page, read once). Read only: changes nothing. Not a rank in any AI. Use for \"is my listing ready for AI shopping\", \"what questions does my listing miss\".",
    inputSchema: {
      product: z.string().max(200).optional().describe("SKU, ASIN or a few words of the title, for a product in the connected account. Empty = list products."),
      link: z.string().max(500).optional().describe("Any Amazon product link or ASIN not in the account (public page, read once)."),
      fresh: z.boolean().optional().describe("Run a new check even if one under 30 days old is saved."),
      brand: z.string().max(80).optional().describe("Brand / Amazon account name. Defaults to the first one."),
    },
    annotations: ro,
  }, async ({ product, link, fresh, brand }) => {
    if (!brainOn()) return fail("The AI shopping check is resting right now. Try again later.");
    if (link && asinFromLink(link)) {
      if (!(await spend(store, ws, "aiChecks"))) return fail(LIMIT_MSG.aiChecks);
      const page = await readAmazonPage(link);
      if (!page.ok) return fail(page.error);
      const r = await aiShoppingCheck({ listing: page.listing, source: "page" });
      if (!r) return fail("Rocco couldn't run the check just now. Try again in a minute.");
      trackServer(ws.id, "ai_check", { via: "mcp", source: "page" });
      return text(aiReadyMarkdown(r));
    }
    const account = pickAccount(ws, brand);
    if (!account) return fail(`Connect Amazon to check your own products with your shoppers' searches (free, read-only until you approve something): ${dash}. Or pass any product link as link.`);
    const found = findProduct(ws, account.id, product);
    if ("list" in found) return text(found.list.length ? `Which product? ${found.list.map((p) => `${p.title.slice(0, 60)} (SKU ${p.sku}, ${p.asin})`).join("; ")}` : `No products yet for ${account.name}. Pass a SKU, or any product link as link.`);
    const saved = Object.values(ws.amazon?.aiReady?.[account.id] ?? {}).find((r) => r.sku === found.sku || (!!found.asin && r.asin === found.asin));
    if (saved && !fresh && !aiReadyDue(saved.at)) return text(aiReadyMarkdown(saved, dash));
    if (!hasAccess(ws) && !isAudit(ws)) return fail(`Connect Amazon first: ${dash}`);
    if (!datadoeOn()) return fail("Amazon isn't reachable right now. Try again later.");
    if (!(await spend(store, ws, "aiChecks"))) return fail(LIMIT_MSG.aiChecks);
    const r = await aiCheckProduct(store, ws, account, found.sku);
    if (!r.ok) return fail(r.error);
    trackServer(ws.id, "ai_check", { via: "mcp", source: "account" });
    return text(aiReadyMarkdown(r.result, dash));
  });
}
