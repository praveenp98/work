/** Ship or Die hackathon traffic tracker (hard rule 5: on every page). Used by the layout and the plain-HTML pages. */
export const TRACKER_SRC = process.env.NEXT_PUBLIC_TRACKER_SRC || "https://www.ship-or-die.com/hackathon/verify.js";
export const TRACKER_SITE_ID = process.env.NEXT_PUBLIC_TRACKER_SITE_ID || "f9fac6eeac39ef1b81208010816a97a15278f3aa";
export const trackerTag = () => `<script defer src="${TRACKER_SRC}" data-site="${TRACKER_SITE_ID}"></script>`;
