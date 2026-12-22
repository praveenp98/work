/**
 * What Rocco has really done in Amazon, per feature: the one source for every "live / dry-run" line on the site,
 * in help, llms.txt, llms-full.txt and /press (fix plan Dec 22, 2026). Change a line here only after a real test on a
 * customer account, and write the date and what ran in docs/PROGRESS.md.
 *
 * Evidence today (docs/PROGRESS.md): Dec 6, 50 bid changes made live on a US account; Dec 8, 9 negative keywords made
 * live on the same account (2 refused by Amazon as duplicates). Everything else that writes to Amazon has passed
 * Amazon's dry-run checks (or validation preview) only.
 */
/** built = the code runs Amazon's check before each change, but no change of this kind has been checked or made on a real account yet. */
export type Status = "live" | "dry_run" | "built" | "read_only" | "early" | "off";

export interface FeatureStatus { status: Status; what: string; note: string }

export const STATUS = {
  sp_bids_negatives: { status: "live", what: "Sponsored Products bid changes and negative keywords", note: "made live in a US account" },
  sp_other: { status: "dry_run", what: "new Sponsored Products campaigns, budgets, placements and budget rules", note: "passed Amazon's dry-run checks; not yet run on a live customer account" },
  brand_ads: { status: "dry_run", what: "Sponsored Brands product image ads", note: "passed Amazon's dry-run checks; not yet run on a live customer account" },
  brand_video: { status: "off", what: "Sponsored Brands video ads", note: "built, switched off until the video provider is connected" },
  listing_copy: { status: "dry_run", what: "listing writes (backend search terms, title, bullets, the monthly listing calendar, product details)", note: "passed Amazon's dry-run checks; not yet run on a live customer account" },
  aplus: { status: "built", what: "A+ pages (text and image modules)", note: "built, with Amazon's check before each page is sent; not yet published on a live customer account" },
  listing_images: { status: "built", what: "putting new images into listing slots 2 to 7", note: "built, with Amazon's check before each image is sent; not yet run on a live customer account. Making the images and downloading them works today" },
  prices: { status: "dry_run", what: "price and removal changes (Buy Box match, aged stock)", note: "passed Amazon's dry-run checks; not yet run on a live customer account" },
  logs: { status: "read_only", what: "Rocco Logs", note: "reads and writes down only; never changes Amazon" },
  non_us: { status: "early", what: "marketplaces outside the US", note: "early access: changes have been verified live in the US only" },
  vendor: { status: "early", what: "Vendor Central", note: "early access" },
} as const satisfies Record<string, FeatureStatus>;
export type FeatureKey = keyof typeof STATUS;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Status: Sponsored Brands product image ads have passed Amazon's dry-run checks…" for one feature. */
export function statusLine(k: FeatureKey, cta = true): string {
  const f = STATUS[k];
  if (f.status === "live") return `Status: ${f.what} have been ${f.note}.`;
  if (f.status === "dry_run") return `Status: ${f.what} have ${f.note}.${cta ? " Connect free to see the plan for your account first." : ""}`;
  if (f.status === "built") return `Status: ${f.what}: ${f.note}.${cta ? " Connect free to see the plan for your account first." : ""}`;
  return `Status: ${cap(f.what)}: ${f.note}.`;
}

/** The whole picture in one paragraph (help, llms-full, /press, the homepage FAQ). */
export function honestStatus(): string {
  return `Honest status: ${cap(STATUS.sp_bids_negatives.what)} have been ${STATUS.sp_bids_negatives.note}. ${cap(STATUS.sp_other.what)}, ${STATUS.brand_ads.what}, ${STATUS.listing_copy.what.replace(/ \(.*\)/, "")} and price changes have passed Amazon's dry-run checks and haven't run on a live customer account yet. A+ pages and images into listing slots are built, with Amazon's check before each one, and haven't run on a live customer account yet. Outside the US and Vendor Central are early access.`;
}

/** Short tag for tables ("Live", "Dry-run checked", …). */
export const statusTag = (k: FeatureKey) => ({ live: "Live", dry_run: "Dry-run checked", built: "Built, not yet run live", read_only: "Read-only", early: "Early access", off: "Off" } as const)[STATUS[k].status];
