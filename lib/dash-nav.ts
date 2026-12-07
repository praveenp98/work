/** Dashboard menu items per plan (components/dash/DashNav.tsx). Pure, so it is unit-tested. */
export const ITEMS = [
  { path: "", label: "Today", icon: "☀️", main: true },
  { path: "/actions", label: "Actions", icon: "⚡", main: true },
  { path: "/products", label: "Products", icon: "💰", main: true },
  { path: "/images", label: "Images", icon: "🎨", main: true },
  { path: "/analytics", label: "Analytics", icon: "📈" },
  { path: "/log", label: "Change log", icon: "🧾" },
  { path: "/tidy", label: "Tidy campaigns", icon: "🗂️" },
  { path: "/report", label: "Report", icon: "📄" },
  { path: "/account", label: "Account", icon: "👤" },
] as const;
export type Item = { path: string; label: string; icon: string; main?: boolean };
/**
 * Rocco Reseller (lib/tier.ts): no Images or Tidy campaigns; Sourcing (the sourcing check) instead, in the main bar.
 * Hire Rocco includes the Reseller jobs (can() is true for every feature), so Sourcing is there too, under More.
 */
const SOURCING: Item = { path: "/sourcing", label: "Sourcing", icon: "🔎", main: true };
/** Agency teams (plan or mode): the all-clients queue right after Today. */
const QUEUE: Item = { path: "/queue", label: "All clients", icon: "🗂", main: true };

export function itemsFor(tier: "full" | "reseller" | "agency", agencyMode = false): Item[] {
  if (tier !== "reseller") {
    const full: Item[] = [...ITEMS];
    full.splice(full.findIndex((i) => i.path === "/analytics") + 1, 0, { ...SOURCING, main: false });
    if (tier === "agency" || agencyMode) full.splice(1, 0, QUEUE);
    return full;
  }
  const out: Item[] = ITEMS.filter((i) => i.path !== "/images" && i.path !== "/tidy");
  out.splice(out.findIndex((i) => i.path === "/products") + 1, 0, SOURCING);
  return out;
}
