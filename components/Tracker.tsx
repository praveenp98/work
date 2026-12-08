/**
 * Ship or Die hackathon traffic verification (required on every page before traffic, rule 5).
 * Rendered inside <head> from the root layout. Env vars can override for another site id.
 */
import { TRACKER_SITE_ID, TRACKER_SRC } from "@/lib/tracker";

export function Tracker() {
  return <script defer src={TRACKER_SRC} data-site={TRACKER_SITE_ID} />;
}
