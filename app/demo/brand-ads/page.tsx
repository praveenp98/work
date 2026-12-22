import type { Metadata } from "next";
import { BrandAdsDemo } from "@/components/demo/BrandAdsDemo";
import "../../demo-brand-ads.css";

/** Auto-playing Brand ads demo (made-up Oakline Kitchen board), for recording. Not for search, not linked from the site. */
export const metadata: Metadata = { title: "Rocco brand ads demo", robots: { index: false, follow: false } };

export default function Page() {
  return <BrandAdsDemo />;
}
