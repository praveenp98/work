import { NextResponse } from "next/server";
import { reportChange } from "@/lib/change-log";
import { allow } from "@/lib/human";
import { isArea } from "@/lib/rules/log-types";
import { LIMIT_MSG, spend } from "@/lib/security";
import { getStore } from "@/lib/store";
import { loadWorkspace } from "@/lib/workspace";

/**
 * Rocco Logs, the Claude Code hook (public/logs/rocco-log-hook.mjs): after a tool call to an Amazon tool, the hook
 * POSTs the tool's name and a short summary of its input here. Auth: the workspace link (Authorization: Bearer <link>,
 * or ?t=). Only Amazon tools are kept; the body is capped at 8 KB; anything that looks like a key is refused.
 * It writes to Rocco's own change log only. Amazon's records confirm (or don't) after the daily pull.
 */
export const dynamic = "force-dynamic";
const MAX_BYTES = 8 * 1024;
/** Tool names worth logging: Amazon's own MCPs and Amazon tools. Everything else is dropped quietly. */
const AMAZON_TOOL = /amazon|seller|selling.?partner|sp.?api|\bads?\b|_ads_|ads_|campaign|listing|datadoe|helium|jungle|datadive|sellerboard|pacvue|perpetua|teikametrics/i;
/** Rocco's own tools already log their changes (source rocco); counting them again would double them. */
const ROCCO = /^mcp__[^_]*rocco/i;
/** Tool calls that only read: not changes, not logged. */
const READ_ONLY = /(^|[_.\s-])(get|list|find|search|read|describe|query|fetch|lookup|show|report|export)s?([_.\s-]|$)/i;

type Hook = { tool?: unknown; input?: unknown; area?: unknown; entity?: unknown; account?: unknown; from?: unknown; to?: unknown; why?: unknown; at?: unknown };
const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Guess the area from the tool name (the hook doesn't know Amazon's model). */
function areaFrom(tool: string): string {
  const t = tool.toLowerCase();
  if (/negative/.test(t)) return "negative";
  if (/bid/.test(t)) return "bid";
  if (/budget/.test(t)) return "budget";
  if (/placement/.test(t)) return "placement";
  if (/price|pricing/.test(t)) return "price";
  if (/aplus|a_plus/.test(t)) return "aplus";
  if (/image/.test(t)) return "images";
  if (/coupon|promo|deal/.test(t)) return "promo";
  if (/listing/.test(t)) return "listing";
  if (/keyword|target/.test(t)) return "target";
  if (/campaign|ad_?group/.test(t)) return "campaign";
  if (/inventory|fba|shipment|inbound/.test(t)) return "stock";
  return "other";
}

export async function POST(req: Request) {
  const u = new URL(req.url);
  const auth = req.headers.get("authorization") ?? "";
  const token = (auth.match(/^Bearer\s+(\S+)$/i)?.[1] ?? u.searchParams.get("t") ?? "").trim();
  const raw = await req.text().catch(() => "");
  if (raw.length > MAX_BYTES) return NextResponse.json({ ok: false, error: "Too big (8 KB max)." }, { status: 413 });
  const store = getStore();
  const ws = store && token ? await loadWorkspace(store, token) : null;
  if (!store || !ws) return NextResponse.json({ ok: false, error: "Unknown Rocco link." }, { status: 401 });
  if (!allow(`logingest:${ws.id}`, 60, 60_000)) return NextResponse.json({ ok: false, error: "Too many at once." }, { status: 429 });
  let b: Hook;
  try { b = JSON.parse(raw || "{}") as Hook; } catch { return NextResponse.json({ ok: false, error: "Send JSON." }, { status: 400 }); }
  const tool = str(b.tool, 120);
  if (!tool) return NextResponse.json({ ok: false, error: "tool is required." }, { status: 400 });
  if (ROCCO.test(tool)) return NextResponse.json({ ok: true, skipped: "Rocco logs its own changes" });
  if (!AMAZON_TOOL.test(tool)) return NextResponse.json({ ok: true, skipped: "not an Amazon tool" });
  const toolLast = tool.split(/__|\//).pop() ?? tool;
  if (READ_ONLY.test(toolLast) && !b.area) return NextResponse.json({ ok: true, skipped: "read-only tool" });
  if (!(await spend(store, ws, "logReports"))) return NextResponse.json({ ok: false, error: LIMIT_MSG.logReports }, { status: 429 });
  const input = (typeof b.input === "string" ? b.input : b.input ? JSON.stringify(b.input) : "").slice(0, 2000).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]");
  const area = isArea(b.area) ? b.area : areaFrom(toolLast);
  const server = tool.startsWith("mcp__") ? tool.split("__")[1] ?? "" : "";
  const e = await reportChange(store, ws, {
    account: str(b.account, 80), area, entity: str(b.entity, 160) || `${toolLast.replace(/[_-]+/g, " ")}${input ? `: ${input.slice(0, 120)}` : ""}`,
    from: str(b.from, 600), to: str(b.to, 600), why: str(b.why, 400), at: str(b.at, 40) || undefined,
    tool: (server ? `${server.replace(/[_-]+/g, " ")} (Claude Code)` : `${tool} (Claude Code)`).slice(0, 60), via: "claude_code_hook",
  });
  if ("error" in e) return NextResponse.json({ ok: false, error: e.error }, { status: 400 });
  return NextResponse.json({ ok: true, id: e.id });
}
