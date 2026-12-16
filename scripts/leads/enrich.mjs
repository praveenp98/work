// Step 2 of the daily run: companies with a signal → the person to email (founder / e-com lead) + work email.
//   node --experimental-strip-types scripts/leads/enrich.mjs data/leads/targets-2026-12-16.json
// Input: [{ company, domain?, orgType, country, employees?, evidence: Evidence[], titles?: string[] }]
// Output: data/leads/leads-<date>.json (Lead[], lib/outbound/engine.ts). Free Monid tools only (30 searches + 30 emails a day).
import { readFileSync, writeFileSync } from "node:fs";
import { findEmail, findPeople } from "./monid.mjs";
import { roleFit } from "../../lib/outbound/engine.ts";

const [file] = process.argv.slice(2);
if (!file) { console.error("usage: enrich.mjs <targets.json>"); process.exit(1); }
const targets = JSON.parse(readFileSync(file, "utf8"));
const date = /(\d{4}-\d{2}-\d{2})/.exec(file)?.[1] ?? new Date().toISOString().slice(0, 10);

const BRAND_TITLES = ["founder", "ceo", "ecommerce"];
const AGENCY_TITLES = ["founder", "ceo"];
const norm = (s) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sameCompany = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x.includes(y) || y.includes(x)); };

const out = [];
let emailQuota = false, searchQuota = false;
for (const t of targets) {
  if (searchQuota) { out.push({ ...t, firstName: "", email: null, note: "not looked up: daily free search limit reached" }); continue; }
  let person = null;
  try {
    for (const title of t.titles ?? (t.orgType === "agency" ? AGENCY_TITLES : BRAND_TITLES)) {
      const people = (await findPeople(t.searchName ?? t.company, title)).filter((p) => sameCompany(p.company, t.searchName ?? t.company));
      people.sort((a, b) => roleFit(b.title) - roleFit(a.title));
      if (people[0] && roleFit(people[0].title) > 0) { person = people[0]; break; }
    }
    let found = null;
    if (person?.linkedinUrl && !emailQuota) {
      try { found = await findEmail(person.linkedinUrl); } catch (e) { if (!e.quota) throw e; emailQuota = true; }
    }
    const [firstName, ...rest] = (person?.name ?? "").split(/\s+/);
    out.push({
      firstName: firstName ?? "", lastName: rest.join(" ") || null, title: person?.title ?? null, company: t.company,
      domain: t.domain ?? found?.domain ?? null, email: found?.email ?? null, emailVerified: found?.verified ?? null,
      linkedinUrl: person?.linkedinUrl ?? null, country: t.country ?? "US", orgType: t.orgType ?? "unknown", employees: t.employees ?? null,
      evidence: t.evidence, note: person ? (found ? null : emailQuota ? "email not looked up yet: daily free limit" : "no work email found") : "no decision maker found",
    });
    console.log(`${t.company}: ${person ? `${person.name} (${person.title})` : "nobody"}${found ? ` <${found.email}>` : ""}`);
  } catch (e) {
    if (e.quota) searchQuota = true;
    console.error(`${t.company}: ${e.message}`);
    out.push({ ...t, firstName: person?.name?.split(/\s+/)[0] ?? "", linkedinUrl: person?.linkedinUrl ?? null, email: null, note: e.message });
  }
}
const dest = `data/leads/leads-${date}.json`;
writeFileSync(dest, JSON.stringify(out, null, 1));
console.log(`\n${out.filter((l) => l.email).length} of ${out.length} with an email → ${dest}`);
