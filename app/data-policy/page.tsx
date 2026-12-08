import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Md } from "@/components/Md";

export const metadata: Metadata = { title: "Data policy", description: "What Rocco reads from Amazon, what it changes, and what it never does (no model training on Amazon data).", alternates: { canonical: "/data-policy" } };
export const dynamic = "force-static";

/** Generated from docs/data-policy.md (the single source), at build time. */
export default function Page() {
  const md = fs.readFileSync(path.join(process.cwd(), "docs", "data-policy.md"), "utf8").replace(/^# .*\n/, "");
  return (
    <section className="prose">
      <h1>Data policy</h1>
      <Md text={md} />
    </section>
  );
}
