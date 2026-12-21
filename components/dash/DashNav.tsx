"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { itemsFor } from "@/lib/dash-nav";

/**
 * The dashboard menu (every /w/<token> page): a sticky tab bar on desktop, an app-style bottom bar on phones with
 * a "More" sheet. Settings lives on the Today page (opened and scrolled to from here).
 */
export function DashNav({ token, tier = "full", agencyMode = false, vendorMode = false }: { token: string; tier?: import("@/lib/tier").Tier; agencyMode?: boolean; vendorMode?: boolean }) {
  const items = itemsFor(tier, agencyMode, vendorMode);
  const path = usePathname() ?? "";
  const base = `/w/${token}`;
  const [more, setMore] = useState(false);
  const active = (p: string) => (p === "" ? path === base : path.startsWith(base + p));

  useEffect(() => {
    document.body.classList.add("has-dashbar");
    const open = () => {
      if (location.hash !== "#settings") return;
      const d = document.getElementById("settings") as HTMLDetailsElement | null;
      if (d) { d.open = true; setTimeout(() => d.scrollIntoView({ behavior: "smooth", block: "start" }), 60); }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => { document.body.classList.remove("has-dashbar"); window.removeEventListener("hashchange", open); };
  }, []);
  useEffect(() => { setMore(false); }, [path]);
  useEffect(() => {
    document.body.classList.toggle("dn-open", more);
    if (!more) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    window.addEventListener("keydown", esc);
    return () => { document.body.classList.remove("dn-open"); window.removeEventListener("keydown", esc); };
  }, [more]);

  const settings = (
    <a href={`${base}#settings`} onClick={(e) => { if (path === base) { e.preventDefault(); history.replaceState(null, "", "#settings"); window.dispatchEvent(new HashChangeEvent("hashchange")); setMore(false); } }}>
      <span aria-hidden>⚙️</span>Settings
    </a>
  );

  return (
    <>
      <nav className="dn" aria-label="Rocco menu">
        <div className="dn-in">
          {items.map((i) => <Link key={i.path} href={base + i.path} className={active(i.path) ? "on" : ""} aria-current={active(i.path) ? "page" : undefined}><span aria-hidden>{i.icon}</span> {i.label}</Link>)}
          {settings}
        </div>
      </nav>

      <nav className="dn-bar" aria-label="Rocco menu">
        {items.filter((i) => i.main).map((i) => <Link key={i.path} href={base + i.path} className={active(i.path) ? "on" : ""} aria-current={active(i.path) ? "page" : undefined}><span aria-hidden>{i.icon}</span><small>{i.label}</small></Link>)}
        <button className={more || items.some((i) => !i.main && active(i.path)) ? "on" : ""} onClick={() => setMore((m) => !m)} aria-expanded={more}><span aria-hidden>☰</span><small>More</small></button>
      </nav>
      {more && (
        <div className="dn-sheet" role="dialog" aria-label="More" onClick={(e) => e.target === e.currentTarget && setMore(false)}>
          <div className="dn-sheet-in">
            <div className="dn-sheet-grid">
              {items.filter((i) => !i.main).map((i) => <Link key={i.path} href={base + i.path} className={active(i.path) ? "on" : ""}><span aria-hidden>{i.icon}</span>{i.label}</Link>)}
              {settings}
            </div>
            <div className="dn-sheet-foot">
              <Link href="/help">Help</Link>
              <form action="/api/auth/signout" method="post"><button className="linkbtn muted">Sign out</button></form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
