/**
 * Self-identification (Amazon Agent Policy, BSA Section 19, in force 4 March 2026): every request Rocco makes toward
 * Amazon (all of them go through DataDoe) says it comes from an automated system.
 *
 * Status: pending DataDoe's confirmation of how this reaches Amazon (docs/DATADOE-AGENT-POLICY-EMAIL.md). Until they
 * answer, every DataDoe call carries these headers. If DataDoe names another header or an Action field, change it here
 * only: every DataDoe call reads `agentHeaders()`, and lib/agent-policy.test.ts checks each call path sends it.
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
