import { actor, roleOf } from "./team";
import type { Workspace } from "./store/types";

/**
 * Agency roles (Dec 7). Every person on a Rocco has one:
 *  - owner     billing, people, rules, pause, everything an approver can do
 *  - approver  approves and undoes changes, pauses a client, edits auto-approve rules
 *  - proposer  sees everything and puts changes forward; an approver makes them
 *  - viewer    reads only
 * Members added before Dec 7 are approvers (what they could do before). Someone holding the team's private link
 * without signing in acts as an approver, unless the owner turned on "sign-in required" (ws.signInRequired): then
 * the link only shows the page and nothing can be made from it.
 */
export type AccessRole = "owner" | "approver" | "proposer" | "viewer";
export type Need = "view" | "propose" | "approve" | "admin";

const RANK: Record<AccessRole, number> = { viewer: 0, proposer: 1, approver: 2, owner: 3 };
const NEED: Record<Need, number> = { view: 0, propose: 1, approve: 2, admin: 3 };

export const ROLE_LABEL: Record<AccessRole, string> = { owner: "Owner", approver: "Approver", proposer: "Proposer", viewer: "Viewer" };

export function personRole(ws: Workspace, email?: string | null): AccessRole | null {
  const r = roleOf(ws, email);
  if (r === "owner") return "owner";
  if (r !== "member") return null;
  return ws.members?.find((m) => m.email === email!.trim().toLowerCase())?.access ?? "approver";
}

export const allows = (role: AccessRole | "link" | null, need: Need, signInRequired = false): boolean => {
  if (role === "link") return !signInRequired && NEED[need] <= NEED.approve;
  return !!role && RANK[role] >= NEED[need];
};

/** The person in this request: their role, or "link" for an unsigned holder of the private link. */
export async function whoIsActing(ws: Workspace): Promise<{ role: AccessRole | "link"; email?: string }> {
  const a = await actor();
  const role = a ? personRole(ws, a.email) : null;
  return role ? { role, email: a!.email } : { role: "link" };
}

/** null when allowed, else the refusal message (403). */
export async function permit(ws: Workspace, need: Need): Promise<string | null> {
  const { role } = await whoIsActing(ws);
  if (allows(role, need, !!ws.signInRequired)) return null;
  if (role === "link") return ws.signInRequired ? "Sign in with Google to do that: your team requires it." : "Only the owner can do that. Sign in with Google.";
  return need === "admin" ? "Only the owner can do that." : need === "approve" ? `You're a ${ROLE_LABEL[role as AccessRole].toLowerCase()} here: an approver needs to approve this.` : "You can view this Rocco but not change it.";
}
