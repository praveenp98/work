import Link from "next/link";
import { MODE_DEFAULTS, type AccountMode } from "@/lib/modes";

/** The top of the dashboard per mode: what this screen leads with, one hint, and the mode's own next step. */
export function ModeFirstScreen({ token, mode, account, hiddenJobs }: { token: string; mode: AccountMode; account?: string; hiddenJobs: number }) {
  const m = MODE_DEFAULTS[mode];
  const next: Record<AccountMode, { href: string; text: string } | null> = {
    agency: { href: `/w/${token}/queue`, text: "Open the all-clients queue" },
    brand: { href: `/w/${token}/products`, text: "Profit by product" },
    reseller: { href: `/w/${token}/reseller`, text: "Buy Box and aged stock" },
    vendor: { href: `/w/${token}/vendor`, text: "Purchase orders and deductions" },
  };
  const n = next[mode];
  return (
    <section className="mode-first" aria-label={`${m.label} mode`}>
      <p className="mode-k">{m.label} mode{account ? ` · ${account}` : ""}</p>
      <h2>{m.focus}</h2>
      <p className="fine">Leading with: {m.lead.join(" · ")}{hiddenJobs ? ` · ${hiddenJobs} job${hiddenJobs === 1 ? "" : "s"} this mode doesn't lead with are under More` : ""}</p>
      <p className="mode-hint">💡 {m.hint}</p>
      {n && <Link className="btn ghost small" href={n.href}>{n.text} →</Link>}
    </section>
  );
}
