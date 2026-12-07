import { AsyncLocalStorage } from "node:async_hooks";
import type { Store, Workspace } from "../store/types";

/**
 * Who allowed an Amazon change. Every live write carries one (lib/amazon/gateway.ts refuses a write without it).
 *  - person: someone tapped Approve (dashboard, text, Slack). `who` = their name, email or "link holder".
 *  - rule:   an auto-approve rule the account owner set (lib/controls.ts) matched the change.
 *  - undo:   someone tapped Undo (putting back the old value is approved by that tap).
 *  - system: Rocco's opt-in automatic undo of a change that made things worse (the owner turned it on).
 */
export type Approval =
  | { by: "person"; who: string }
  | { by: "rule"; ruleId: string; rule: string }
  | { by: "undo"; who: string }
  | { by: "system"; why: "auto_undo" };

/** The context every Amazon call runs in: which organisation, which of its accounts, who approved. */
export interface Guard {
  store: Store;
  workspaceId: string;
  /** The organisation's own Amazon accounts (DataDoe ids). A call for any other account is refused (no cross-account access). */
  accountIds: string[];
  /** Accounts the team paused (one switch per client): nothing is changed in them. */
  paused: string[];
  approval: Approval;
  proposedBy?: string;
}

const als = new AsyncLocalStorage<Guard>();

export const currentGuard = (): Guard | undefined => als.getStore();

export function guardFor(store: Store, ws: Pick<Workspace, "id" | "amazon">, approval: Approval, proposedBy?: string): Guard {
  const accounts = ws.amazon?.accounts ?? [];
  return { store, workspaceId: ws.id, accountIds: accounts.map((a) => a.id), paused: accounts.filter((a) => a.pausedAt).map((a) => a.id), approval, proposedBy };
}

/** Run Amazon work for this organisation with this approval. Every route that changes something in Amazon uses it. */
export function withAmazon<T>(store: Store, ws: Pick<Workspace, "id" | "amazon">, approval: Approval, fn: () => Promise<T>, proposedBy?: string): Promise<T> {
  return als.run(guardFor(store, ws, approval, proposedBy), fn);
}

export const approvalText = (a: Approval) =>
  a.by === "person" ? `approved by ${a.who}` : a.by === "rule" ? `auto-approved by rule "${a.rule}"` : a.by === "undo" ? `undone by ${a.who}` : "undone automatically (it made things worse; automatic undo is on)";
