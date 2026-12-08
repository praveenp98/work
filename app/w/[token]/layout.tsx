import { loadWorkspaceForPage } from "@/lib/workspace-page";
import type { ReactNode } from "react";
import { DashNav } from "@/components/dash/DashNav";
import { getStore } from "@/lib/store";
import { tierOf } from "@/lib/tier";
import { loadWorkspace } from "@/lib/workspace";

/** Every Rocco page (today, actions, products, images, analytics, log, tidy, report) shares one menu. */
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ token: string }> }) {
  const { token } = await params;
  // The menu follows the plan: Rocco Reseller teams see Sourcing instead of Images and Tidy (lib/tier.ts).
  const store = getStore();
  const ws = store ? await loadWorkspaceForPage(store, token).catch(() => null) : null;
  return (
    <>
      <DashNav token={token} tier={ws ? tierOf(ws) : "full"} agencyMode={ws?.accountMode === "agency" || (ws?.amazon?.accounts?.length ?? 0) > 1} vendorMode={ws?.accountMode === "vendor" || !!ws?.amazon?.accounts?.some((a) => a.accountType === "VENDOR" || a.mode === "vendor")} />
      {children}
    </>
  );
}
