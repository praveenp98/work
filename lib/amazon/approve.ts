import { actor, displayName, roleOf } from "../team";
import type { Store, Workspace } from "../store/types";
import { withAmazon, type Approval } from "./guard";

/**
 * Approvals from a person in a request (dashboard tap, text, Slack). The approver is the signed-in teammate when we
 * know them (named in the change log), otherwise whoever holds the team's private link.
 */
export async function personApproval(ws: Workspace, kind: "person" | "undo" = "person"): Promise<Approval> {
  const a = await actor();
  const who = a && roleOf(ws, a.email) ? displayName(ws, a.email) : "the team's private link";
  return kind === "undo" ? { by: "undo", who } : { by: "person", who };
}

/** Run Amazon work approved by the person making this request. */
export async function asPerson<T>(store: Store, ws: Workspace, fn: () => Promise<T>): Promise<T> {
  return withAmazon(store, ws, await personApproval(ws), fn);
}

/** Run an undo approved by the person making this request. */
export async function asUndo<T>(store: Store, ws: Workspace, fn: () => Promise<T>): Promise<T> {
  return withAmazon(store, ws, await personApproval(ws, "undo"), fn);
}
