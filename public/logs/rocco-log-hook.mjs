#!/usr/bin/env node
// Rocco Logs: Claude Code hook (PostToolUse). After Claude Code calls an Amazon tool (Amazon's Ads or Seller MCP,
// Helium 10, DataDive, DataDoe...), this sends the tool's name and a short summary of what it changed to your Rocco
// change log. It never sends keys, tokens, passwords, emails or addresses, and it never blocks Claude Code: on any
// problem it exits quietly. Read-only calls (get_, list_, find_...) are skipped by Rocco.
//
// Setup: put this file in ~/.claude/hooks/, set ROCCO_TOKEN to your Rocco link token (the part after /w/ in your
// dashboard address), and add the "hooks" block from https://rocco.works/logs/claude-settings.json to
// ~/.claude/settings.json. Full guide: https://rocco.works/logs/setup
const TOKEN = process.env.ROCCO_TOKEN || "";
const URL = process.env.ROCCO_LOG_URL || "https://rocco.works/api/log/ingest";
// Only these input fields are sent (ids, values, names). Everything else stays on your computer.
const KEEP = /^(campaign|ad_?group|keyword|target|sku|asin|marketplace|state|status|bid|budget|daily_?budget|price|title|name|match_?type|placement|percentage|bullet|search_?terms|generic_?keyword|coupon|discount|start|end|type|.*_?ids?)$/i;
const SECRET = /(token|secret|password|passwd|authorization|api_?key|cookie|email|phone|address|buyer|recipient)/i;

function pick(x, depth = 0, out = {}) {
  if (!x || typeof x !== "object" || depth > 4) return out;
  for (const [k, v] of Object.entries(x)) {
    if (SECRET.test(k)) continue;
    if (v && typeof v === "object") { pick(Array.isArray(v) ? v[0] : v, depth + 1, out); continue; }
    const key = k.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
    if (KEEP.test(key) && Object.keys(out).length < 12 && !(key in out)) out[key] = String(v).slice(0, 120);
  }
  return out;
}

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => { raw += c; if (raw.length > 200_000) process.exit(0); });
process.stdin.on("end", async () => {
  try {
    if (!TOKEN) return;
    const e = JSON.parse(raw || "{}");
    const tool = String(e.tool_name || "");
    if (!tool.startsWith("mcp__") || /rocco/i.test(tool.split("__")[1] || "")) return; // Rocco logs its own changes
    const input = pick(e.tool_input);
    const body = JSON.stringify({ tool, input });
    if (body.length > 8000) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    await fetch(URL, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TOKEN}` }, body, signal: ctl.signal }).catch(() => {});
    clearTimeout(timer);
  } catch { /* never block Claude Code */ }
  process.exit(0);
});
