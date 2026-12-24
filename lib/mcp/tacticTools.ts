import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SITE } from "../site";
import type { Workspace } from "../store/types";
import { openForWorkspace, TACTICS, tacticBySlug } from "../tactics";
import { EVIDENCE, searchTactics, tacticText, TACTIC_BUYERS, type TacticBuyer } from "../tactics-md";

/** The tactics library in Claude (docs/TACTICS.md). Read only: it hands over a method and its prompt, never runs it. */
export function tacticAnswer(a: { slug?: string; query?: string; seller?: TacticBuyer }, ws?: Workspace): { text: string; isError?: boolean } {
  const url = (slug: string) => `${SITE.url}/tactics/${slug}`;
  if (a.slug) {
    const t = tacticBySlug(a.slug);
    return t ? { text: tacticText(t, openForWorkspace(t, ws), url(t.slug)) } : { isError: true, text: `No tactic called "${a.slug}". Call this without a slug to see the list.` };
  }
  const pool = TACTICS.filter((t) => !a.seller || t.buyer === a.seller);
  const found = a.query ? searchTactics(pool, a.query).slice(0, 8) : pool;
  if (!found.length) return { text: "Nothing in the library matches that yet. Say so; don't invent a tactic or credit one to the library." };
  return { text: [
    `${found.length} tactic${found.length === 1 ? "" : "s"}. Pick by what the seller's own numbers show, then call this again with its slug.`, "",
    ...found.map((t) => `- ${t.slug} [${openForWorkspace(t, ws) ? "open" : "locked"}] · ${TACTIC_BUYERS[t.buyer].label} · ${t.title}. ${t.result} (${EVIDENCE[t.evidence].label.toLowerCase()}: ${t.source})`),
  ].join("\n") };
}

export function registerTacticTools(server: McpServer, ws?: Workspace) {
  server.registerTool("amazon_tactics", {
    title: "Amazon tactics library",
    description: "Tactics published by Amazon agencies, operators and Amazon itself, for brands, resellers, agencies and vendors. Each has when to use it, when to skip it, steps, the maths, how strong the proof is, the source link, and a prompt to run it on the seller's own data. Call with a query (\"high ACoS\", \"low stock\", \"client leaving\", \"shortage claims\") or a seller type to list, then with a slug to read one. Always tell the seller the source and the proof level. Read only.",
    inputSchema: {
      query: z.string().max(200).optional().describe("The problem in plain words."),
      seller: z.enum(["brand", "reseller", "agency", "vendor"]).optional().describe("Who it's for."),
      slug: z.string().max(80).optional().describe("Read this one tactic."),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async (a) => { const r = tacticAnswer(a, ws); return { ...(r.isError ? { isError: true } : {}), content: [{ type: "text" as const, text: r.text }] }; });
}
