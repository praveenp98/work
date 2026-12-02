"use client";
import posthog from "posthog-js";

/**
 * Product analytics (PostHog), off until POSTHOG_KEY is set in Vercel. No NEXT_PUBLIC_ prefix (Vercel warns when a
 * NEXT_PUBLIC_ variable is marked Sensitive): the root layout reads it on the server and hands it to <Analytics>.
 *  - Page views + the funnel events Rocco fires (docs/ANALYTICS.md).
 *  - Private team links (/w/rw_…, /mcp/rw_…) are scrubbed from every URL before anything leaves the browser.
 *  - Session replays only on public pages (home, pricing, help…), never inside a customer's Rocco, and every input
 *    is masked.
 *  - Sent through rocco.works/ingest (next.config rewrites), so ad blockers don't drop the funnel.
 * The hackathon traffic tracker (components/Tracker.tsx) is separate and stays on every page.
 */
let KEY: string | undefined;
let UI_HOST = "https://us.posthog.com";
let started = false;

/** Set once from the server (layout) before any event is sent. */
export function configureAnalytics(key?: string, uiHost?: string) {
  if (key) KEY = key;
  if (uiHost) UI_HOST = uiHost;
}

export const scrub = (s: string) => s.replace(/\/(w|mcp|j)\/[A-Za-z0-9_-]{6,}/g, "/$1/[team]").replace(/([?&](t|token|key)=)[^&#]+/g, "$1[x]");
const isApp = (path: string) => /^\/(w|me|welcome|mcp|j)(\/|$)/.test(path);

/**
 * Internal switch (same as brandarenas.com / appbroom.com): rocco.works/?internal=1 once per device stops PostHog
 * capture and replays there; ?internal=0 turns it back on. Kept in localStorage.ph_internal.
 */
function internalFlag(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get("internal");
    if (q === "1") localStorage.setItem("ph_internal", "1");
    if (q === "0") localStorage.removeItem("ph_internal");
    return localStorage.getItem("ph_internal") === "1";
  } catch { return false; }
}
let internal = false;

/** Known browser and bot noise that isn't Rocco's code: Outlook/Bing link scanners and an iOS WebView quirk. */
const NOISE = /Object Not Found Matching Id:\d+, MethodName:update|Can't find variable: EmptyRanges/;

export function startAnalytics() {
  if (!KEY || started || typeof window === "undefined") return;
  started = true;
  internal = internalFlag();
  // A tab left open across a deploy asks for code that's gone (ChunkLoadError): reload once to get the new build.
  try {
    window.addEventListener("error", (e) => {
      if (!/ChunkLoadError|Loading chunk|Failed to load chunk/.test(String(e.message ?? e.error))) return;
      if (sessionStorage.getItem("chunk_reload")) return;
      sessionStorage.setItem("chunk_reload", "1");
      location.reload();
    });
  } catch { /* storage blocked: skip */ }
  posthog.init(KEY, {
    api_host: "/ingest",
    ui_host: UI_HOST,
    capture_pageview: false, // sent by trackPage with a scrubbed URL
    capture_pageleave: true,
    autocapture: true,
    persistence: "localStorage+cookie",
    session_recording: { maskAllInputs: true },
    disable_session_recording: true, // turned on per page below (public pages only)
    before_send: (e) => {
      if (!e) return e;
      if (e.event === "$exception" && NOISE.test(JSON.stringify(e.properties?.$exception_values ?? e.properties?.$exception_list ?? ""))) return null;
      for (const k of ["$current_url", "$pathname", "$referrer", "$initial_referrer", "$initial_current_url"]) {
        const v = e.properties?.[k];
        if (typeof v === "string") e.properties[k] = scrub(v);
      }
      return e;
    },
  });
  try {
    if (internal) { posthog.opt_out_capturing(); posthog.stopSessionRecording(); }
    else if (new URLSearchParams(window.location.search).get("internal") === "0") posthog.opt_in_capturing();
  } catch { /* never break the page */ }
}

export function trackPage(path: string) {
  if (!KEY) return;
  startAnalytics();
  if (isApp(path) || internal) posthog.stopSessionRecording();
  else posthog.startSessionRecording();
  posthog.capture("$pageview", { $current_url: scrub(window.location.href), $pathname: scrub(path) });
}

/** A funnel step or action. Never pass secrets, emails or customer data in props. */
export function track(event: string, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!KEY) return;
  startAnalytics();
  posthog.capture(event, props);
}

/** Tie this browser to a team (workspace id: not a secret), so server events (paid, connected) join the funnel. */
export function identifyTeam(teamId: string, props: Record<string, string | number | boolean> = {}) {
  if (!KEY || !teamId) return;
  startAnalytics();
  posthog.identify(teamId, props);
}
