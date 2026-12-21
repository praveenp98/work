import { SITE } from "./site";

/**
 * Rocco Logs setup text (/logs/setup). One Claude or ChatGPT project for all Amazon work, with these instructions,
 * so every tool's change lands in the Rocco log. Best effort: the AI follows them when it makes a change.
 */
export const PROJECT_INSTRUCTIONS = `This project is where I work on my Amazon account(s). Rocco keeps the change log.

Rules for every chat in this project:
1. Before changing anything in Amazon, say exactly what will change and wait for my yes.
2. Right after ANY tool changes something in Amazon (Amazon's own Ads or Seller connectors, Helium 10, DataDive, DataDoe, or a change I tell you I made in Seller Central), call Rocco's log_change tool once per change with:
   - account (which account, if I have more than one)
   - area: bid, budget, state, target, negative, campaign, placement, listing, price, aplus, images, promo, stock or other
   - entity: what changed, e.g. "keyword gym journal" or "SKU-123 title"
   - entity_id: Amazon's id or the SKU, when you have it
   - campaign, from, to (old and new value)
   - tool: the tool that made the change, e.g. "Amazon Ads MCP" or "Helium 10"
   - why: one line
3. Changes made with Rocco's own tools are logged already: don't log them again.
4. Never put keys, passwords or customer details in the log.
5. When I ask what changed or who changed something, use Rocco's account_log (filters: account, area, tool, dates, outside changes). For a weekly view across accounts, use account_log_summary.`;

export const HOOK_URL = `${SITE.url}/logs/rocco-log-hook.mjs`;
export const SETTINGS_URL = `${SITE.url}/logs/claude-settings.json`;
export const SETTINGS_SNIPPET = `{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "mcp__.*",
        "hooks": [
          { "type": "command", "command": "node ~/.claude/hooks/rocco-log-hook.mjs", "timeout": 5 }
        ]
      }
    ]
  }
}`;
export const HOOK_INSTALL = `mkdir -p ~/.claude/hooks
curl -fsSL ${SITE.url}/logs/rocco-log-hook.mjs -o ~/.claude/hooks/rocco-log-hook.mjs`;
