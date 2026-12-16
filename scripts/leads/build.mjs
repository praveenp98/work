// Step 3 of the daily run: leads → dedupe → suppress → score → offer → first line → a report + Smartlead rows.
//   node --experimental-strip-types scripts/leads/build.mjs data/leads/leads-2026-12-16.json [more files…]
// Reads data/leads/suppression.json ({ emails, domains, names }) on top of the built-in list.
// Writes data/leads/report-<date>.md and data/leads/smartlead-<date>.json ({ hire: rows[], aplus: rows[], agency: rows[] }).
// Sends nothing. Loading rows into Smartlead DRAFT campaigns is a separate, approved step (docs/LEAD-ENGINE.md).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { BUILT_IN_SUPPRESSION, mergeSuppression, rank, smartleadRow } from "../../lib/outbound/engine.ts";

const files = process.argv.slice(2);
if (!files.length) { console.error("usage: build.mjs <leads.json>…"); process.exit(1); }
const today = process.env.TODAY ?? new Date().toISOString().slice(0, 10);
const leads = files.flatMap((f) => JSON.parse(readFileSync(f, "utf8")));
const extra = existsSync("data/leads/suppression.json") ? JSON.parse(readFileSync("data/leads/suppression.json", "utf8")) : {};
const ranked = rank(leads, mergeSuppression(BUILT_IN_SUPPRESSION, extra), today);

const rows = { hire: [], aplus: [], agency: [] };
for (const s of ranked) if (s.sendable) rows[s.offer].push(smartleadRow(s));
writeFileSync(`data/leads/smartlead-${today}.json`, JSON.stringify(rows, null, 1));

const cell = (v) => String(v ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
const md = [
  `# Leads ${today}`, "",
  `${ranked.length} people, ${ranked.filter((s) => s.sendable).length} ready for a draft (hire ${rows.hire.length}, A+ ${rows.aplus.length}, agency ${rows.agency.length}).`, "",
  "| # | Name | Company | Signal | Score | Offer | Email | Why | First line | Held because |",
  "|---|---|---|---|---|---|---|---|---|---|",
  ...ranked.map((s, i) => `| ${i + 1} | ${cell(`${s.firstName} ${s.lastName ?? ""}`.trim() || "?")}${s.title ? ` (${cell(s.title)})` : ""} | ${cell(s.company)} | ${cell(s.evidence.map((e) => e.kind).join(", "))} | ${s.score} | ${s.offer} | ${s.email ? (s.emailVerified ? "verified" : "found") : "none"} | ${cell(s.why)} | ${cell(s.firstLine)} | ${cell(s.blockedBy.join("; "))} |`),
].join("\n");
writeFileSync(`data/leads/report-${today}.md`, md);
console.log(md.split("\n").slice(0, 3).join("\n"));
