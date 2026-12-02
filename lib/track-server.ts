/**
 * Server-side funnel events (signed up, paid, Amazon connected, first jobs, approvals) to PostHog's capture API.
 * Fire-and-forget: never slows or breaks a request. Off without POSTHOG_KEY. distinctId = workspace id.
 */
const HOST = process.env.POSTHOG_HOST || "https://us.i.posthog.com";

export function trackServer(distinctId: string, event: string, props: Record<string, string | number | boolean | undefined> = {}): void {
  const key = process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || !distinctId) return;
  fetch(`${HOST}/capture/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: key, event, distinct_id: distinctId, properties: { ...props, $lib: "rocco-server" }, timestamp: new Date().toISOString() }),
  }).catch(() => {});
}

/**
 * Join the browser's anonymous PostHog person to the team (workspace id) at signup/sign-in, server-side, so one
 * visitor's page views, hire sheet and signed_up land on one person even if the browser never reaches a team page.
 * Reads posthog-js's own cookie (ph_<key>_posthog). Fire-and-forget.
 */
export function identifyServer(cookieHeader: string | null | undefined, teamId: string, props: Record<string, string | number | boolean | undefined> = {}): void {
  const key = process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || !teamId || !cookieHeader) return;
  const raw = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`ph_${key}_posthog=`))?.split("=").slice(1).join("=");
  let anon: string | undefined;
  try { anon = raw ? (JSON.parse(decodeURIComponent(raw)) as { distinct_id?: string }).distinct_id : undefined; } catch { anon = undefined; }
  if (!anon || anon === teamId) return;
  fetch(`${HOST}/capture/`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: key, event: "$identify", distinct_id: teamId, properties: { $anon_distinct_id: anon, $set: props, $lib: "rocco-server" }, timestamp: new Date().toISOString() }),
  }).catch(() => {});
}
