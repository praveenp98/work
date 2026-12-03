import { SITE } from "./site";

/**
 * UTM tags for links Rocco puts in emails (Dec 3, review item 26). Checked Dec 3: the app itself sends no email yet
 * (reminders go by iMessage / WhatsApp / Slack; lead magnets show results on the page; lib/leads.ts only stores).
 * Every rocco.works link in any email Rocco sends from now on goes through emailLink, so PostHog and the hackathon
 * tracker see utm_source=email. Campaign names: reminder, welcome, digest, magnet_<slug>, partner, receipt…
 *
 *   emailLink("/w/rw_x", "welcome") → https://rocco.works/w/rw_x?utm_source=email&utm_medium=email&utm_campaign=welcome
 *
 * Links to other sites are returned unchanged (never tag someone else's URL). Existing utm_* values are replaced;
 * other query params and the #hash are kept.
 */
export const campaignTag = (s: string) => s.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "email";

const OURS = new Set([new URL(SITE.url).host, SITE.domain, `www.${SITE.domain}`]);

export function emailLink(url: string, campaign: string, content?: string): string {
  let u: URL;
  try { u = new URL(url, SITE.url); } catch { return url; }
  if (!OURS.has(u.host)) return url;
  u.searchParams.set("utm_source", "email");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", campaignTag(campaign));
  if (content) u.searchParams.set("utm_content", campaignTag(content));
  else u.searchParams.delete("utm_content");
  return u.toString();
}

/** Every rocco.works link inside a plain-text or HTML email body, tagged (other links untouched). */
export function tagEmailLinks(body: string, campaign: string): string {
  return body.replace(/https?:\/\/(?:www\.)?rocco\.works(?:\/[^\s"'<>)]*)?/g, (m) => {
    const trail = /[.,;:!?]+$/.exec(m)?.[0] ?? "";
    return emailLink(m.slice(0, m.length - trail.length), campaign) + trail;
  });
}
