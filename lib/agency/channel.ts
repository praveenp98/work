import type { Store, Workspace } from "../store/types";

/**
 * Channel protection: an agency's clients are the agency's, not Rocco's.
 *  - Client-facing surfaces (portal /c, invite /i, weekly PDF and email) carry the agency's brand only: no Rocco name,
 *    logo, links or offers.
 *  - Rocco never markets to an agency's client: a lead whose email or company domain belongs to an agency's client
 *    contacts is stored without marketing consent and flagged, so no Rocco email or offer ever goes to them.
 *  - A client's Amazon account connected to an agency can't be connected to another Rocco team (one account, one
 *    team, checked at connect), so Rocco's own plans never pull a client away from its agency.
 * Client contacts = the recipients of each account's weekly report (the only client emails Rocco holds).
 */
const FREE_MAIL = /^(gmail|googlemail|yahoo|outlook|hotmail|live|icloud|me|aol|proton|protonmail|gmx|zoho|yandex|mail)\./i;

export function clientContacts(ws: Pick<Workspace, "clientReports">): { emails: Set<string>; domains: Set<string> } {
  const emails = new Set<string>(), domains = new Set<string>();
  for (const s of Object.values(ws.clientReports ?? {})) for (const e of s.to) {
    const x = e.toLowerCase();
    emails.add(x);
    const d = x.split("@")[1];
    if (d && !FREE_MAIL.test(d)) domains.add(d);
  }
  return { emails, domains };
}

/** Is this email an agency's client (exact email, or a company domain one of their contacts uses)? */
export async function agencyClientOf(store: Store | null, email: string): Promise<boolean> {
  if (!store) return false;
  const e = email.trim().toLowerCase();
  const d = e.split("@")[1] ?? "";
  for (const ws of await store.listAmazonWorkspaces()) {
    if (!ws.clientReports) continue;
    const c = clientContacts(ws);
    if (c.emails.has(e) || (d && c.domains.has(d))) return true;
  }
  return false;
}

export const PROTECTED_NOTE = "agency client: channel protected, no Rocco marketing";
