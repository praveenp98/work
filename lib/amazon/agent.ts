/**
 * Self-identification (Amazon Agent Policy, BSA Section 19, in force 4 March 2026). Every DataDoe call carries these
 * headers (lib/agent-policy.test.ts checks each call path).
 *
 * DataDoe answered (Dec 8): these headers are NOT forwarded to Amazon. DataDoe calls Amazon with its own SP/Ads
 * application and its own user-agent (DataDoe/Connector, /Actions-API, /Actions-MCP …), so Amazon sees DataDoe's app,
 * never "Rocco". Don't claim on the site that Rocco's identification reaches Amazon (docs/DECISIONS.md, Dec 8).
 */
export const AGENT = {
  name: "Rocco",
  version: "1.0",
  url: "https://rocco.works/agent",
  /** What the agent is, in plain words (also on /agent). */
  description: "Rocco is an automated software agent. It reads Amazon data and makes changes only after a person approves them, or under an auto-approve rule the account owner set.",
} as const;

export const AGENT_UA = `${AGENT.name}/${AGENT.version} (automated agent; +${AGENT.url})`;

export function agentHeaders(): Record<string, string> {
  return { "user-agent": AGENT_UA, "x-rocco-agent": "automated; rocco.works" };
}
