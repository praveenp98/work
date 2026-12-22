/** Dashboard menu items per plan (components/dash/DashNav.tsx). Pure, so it is unit-tested. */
export const ITEMS = [
  { path: "", label: "Today", icon: "☀️", main: true },
  { path: "/actions", label: "Actions", icon: "⚡", main: true },
  { path: "/products", label: "Products", icon: "💰", main: true },
  { path: "/listings", label: "Listing calendar", icon: "🗓️" },
  { path: "/ai-shopping", label: "AI shopping", icon: "🤖" },
  { path: "/images", label: "Images", icon: "🎨", main: true },
  { path: "/brand-ads", label: "Brand ads", icon: "🎬" },
  { path: "/launch-kit", label: "Launch kit", icon: "🚀" },
  { path: "/analytics", label: "Analytics", icon: "📈" },
  { path: "/log", label: "Change log", icon: "📜" },
  { path: "/tidy", label: "Tidy campaigns", icon: "🗂️" },
  { path: "/report", label: "Report", icon: "📄" },
  { path: "/account", label: "Account", icon: "👤" },
] as const;
export type Item = { path: string; label: string; icon: string; main?: boolean };
/**
 * Rocco Reseller (lib/tier.ts): no Images, Listing calendar or Tidy campaigns; Sourcing (the sourcing check) instead, in the main bar.
 * Hire Rocco includes the Reseller jobs (can() is true for every feature), so Sourcing is there too, under More.
 */
const SOURCING: Item = { path: "/sourcing", label: "Sourcing", icon: "🔎", main: true };
/** Invoice vault (lib/invoices.ts): main for resellers, under More for brands. */
const INVOICES: Item = { path: "/invoices", label: "Invoices", icon: "🧾", main: true };
/** Agency teams (plan or mode): the all-clients queue right after Today. */
const QUEUE: Item = { path: "/queue", label: "All clients", icon: "🗂", main: true };

/** Account health (every plan) and brand defense; Vendor Central only when a vendor account is connected or chosen. */
const HEALTH: Item = { path: "/health", label: "Health", icon: "🩺" };
const VENDOR: Item = { path: "/vendor", label: "Vendor", icon: "🏭" };

/** Rocco Listings: the listing products only (home = the calendar). Rocco Logs: the change log only. */
const LISTINGS_PATHS = ["/listings", "/products", "/ai-shopping", "/images", "/launch-kit", "/log", "/account"];
const LOGS_PATHS = ["/log", "/account"];

export function itemsFor(tier: "full" | "reseller" | "agency" | "listings" | "logs", agencyMode = false, vendorMode = false): Item[] {
  if (tier === "listings" || tier === "logs") {
    const keep = tier === "listings" ? LISTINGS_PATHS : LOGS_PATHS;
    return keep.map((p) => ITEMS.find((i) => i.path === p)!).map((i) => ({ ...i, main: i.path !== "/account" }));
  }
  let out: Item[];
  if (tier !== "reseller") {
    out = [...ITEMS];
    out.splice(out.findIndex((i) => i.path === "/analytics") + 1, 0, { ...SOURCING, main: false }, { ...INVOICES, main: false });
    if (tier === "agency" || agencyMode) out.splice(1, 0, QUEUE);
  } else {
    out = ITEMS.filter((i) => i.path !== "/images" && i.path !== "/brand-ads" && i.path !== "/tidy" && i.path !== "/launch-kit" && i.path !== "/listings");
    out.splice(out.findIndex((i) => i.path === "/products") + 1, 0, SOURCING, INVOICES);
  }
  out.splice(out.findIndex((i) => i.path === "/log"), 0, HEALTH);
  if (vendorMode) out.splice(out.findIndex((i) => i.path === "/products") + 1, 0, VENDOR);
  return out;
}
