/**
 * The free public sourcing check (/free/sourcing-roi-check) runs on one connected Amazon account's API quota
 * (a DataDoe sellerOrVendorId in ROCCO_PUBLIC_SOURCING_ACCOUNT; competitive summaries and fee estimates need a seller
 * account). Praveen's rule (Dec 3, 2026): his own or client accounts never power public tools, so this stays unset
 * until a dedicated account exists. Unset → the tool is hidden from /free, the sitemap and llms.txt, and its page is a
 * noindex "coming soon". Set (and redeployed) → everything shows. Kept dependency-free so static pages can import it.
 */
export const publicSourcingAccount = () => process.env.ROCCO_PUBLIC_SOURCING_ACCOUNT?.trim() || null;
export const publicSourcingOn = () => !!publicSourcingAccount();
