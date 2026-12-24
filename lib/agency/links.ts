import { createHmac } from "node:crypto";
import { secretOk } from "../security";

/**
 * Signed links an agency hands to its clients (no login): the client portal (one account, read-only) and the client
 * invite (connect a client's Amazon into the agency's Rocco). The link carries the team, the account and a version;
 * bumping the version on the workspace revokes every older link. Purpose is part of the signature, so a portal link
 * can't be used as an invite.
 */
export type LinkPurpose = "portal" | "invite" | "tactic"; // "tactic": opens one tactic page (lib/tactics.ts), ws = its slug

function secret(): string | null {
  const e = process.env;
  const s = e.ROCCO_LINK_SECRET || e.ROCCO_VAULT_KEY || e.SUPABASE_SERVICE_ROLE_KEY || e.SUPABASE_SECRET_KEY || e.CRON_SECRET;
  return s ? `rocco-link-v1:${s}` : e.NODE_ENV !== "production" ? "rocco-link-v1:dev-only" : null;
}
const sig = (purpose: LinkPurpose, body: string, s: string) => createHmac("sha256", s).update(`${purpose}.${body}`).digest("base64url").slice(0, 32);

export interface LinkData { ws: string; account?: string; v: number; exp?: number }

export function signLink(purpose: LinkPurpose, d: LinkData): string | null {
  const s = secret();
  if (!s) return null;
  const body = Buffer.from(JSON.stringify(d)).toString("base64url");
  return `${body}.${sig(purpose, body, s)}`;
}

export function readLink(purpose: LinkPurpose, code: string | null | undefined, now = Date.now()): LinkData | null {
  const s = secret();
  if (!s || !code || code.length > 600) return null;
  const [body, mac] = code.split(".");
  if (!body || !mac || !secretOk(mac, sig(purpose, body, s))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as LinkData;
    if (typeof d.ws !== "string" || typeof d.v !== "number") return null;
    if (d.exp && d.exp < now) return null;
    return d;
  } catch { return null; }
}
