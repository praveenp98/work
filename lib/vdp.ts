import { SITE } from "./site";

/**
 * Vulnerability disclosure policy (Dec 22, 2026): /vdp page + /.well-known/security.txt (RFC 9116).
 * One source for both. Keep promises here modest and true: a person reads the inbox; there is no paid bounty.
 */
export const VDP = {
  contact: SITE.contactEmail,
  updated: "2026-12-22",
  /** First reply promise (shown on /vdp and /security). */
  ackDays: 3,
  /** Fix target for confirmed high-severity issues. */
  fixDays: 30,
  inScope: [
    "rocco.works and every page under it, including team dashboards (/w/…) and the review and preview links",
    "Rocco's API routes (/api/…)",
    "The Rocco connector for Claude and ChatGPT (/mcp and /mcp/login) and its sign-in (/oauth/… and /.well-known/…)",
    "How Rocco stores and protects team data: team links, sign-in, approvals, the change log, uploaded files",
  ],
  outOfScope: [
    "Amazon, DataDoe, Dodo Payments, Supabase, Vercel, Anthropic, Google and other services Rocco uses: report to them directly",
    "Denial of service, load or volume testing, and anything that slows the site for others",
    "Social engineering, phishing, or physical access to anyone involved with Rocco",
    "Spam or email deliverability (SPF, DKIM, DMARC) findings without a working attack",
    "Missing headers, banner versions or best-practice notes without a working attack",
    "Clickjacking on pages with no sensitive action, CSRF on logout, self-XSS",
    "Results from automated scanners that you haven't confirmed by hand",
  ],
  rules: [
    "Test only with a workspace you made yourself. Don't access, change or delete other teams' data. If you reach someone else's data by accident, stop, don't keep it, and tell us.",
    "Never connect, change or test against an Amazon account you don't own. Rocco's changes reach real Amazon accounts.",
    "Don't make purchases you don't intend to keep, or use payment details that aren't yours.",
    "Keep automated requests gentle: no more than 5 requests a second.",
    "Give us a reasonable time to fix an issue before you share it publicly (we ask for 90 days, sooner once it's fixed).",
    "Don't ask for payment in exchange for a report.",
  ],
} as const;

/** RFC 9116 security.txt. Expires one year after `now` (the file is generated per request). */
export function securityTxt(now = new Date()): string {
  const expires = new Date(now.getTime() + 365 * 86_400_000);
  expires.setUTCHours(0, 0, 0, 0);
  return [
    `Contact: mailto:${VDP.contact}`,
    `Expires: ${expires.toISOString()}`,
    `Policy: ${SITE.url}/vdp`,
    "Preferred-Languages: en",
    `Canonical: ${SITE.url}/.well-known/security.txt`,
    "",
  ].join("\n");
}
