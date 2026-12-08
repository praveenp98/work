/**
 * Veen, the founder (Dec 8). The story is simple on purpose (Praveen, Dec 8): Veen manages Amazon ad accounts every day
 * and automated the repetitive part of that job. No single-account case study (dropped Dec 8, docs/DECISIONS.md).
 *
 * Photo: public/veen.jpg (square, 400×400). photoUrl() checks the file at build time; a round "V" shows without it.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

export const FOUNDER = {
  name: "Veen",
  years: 7,
  x: "https://x.com/veenonx",
  instagram: "https://instagram.com/veenonig",
  line: "I manage Amazon ad accounts every day. Most mornings were the same checks: wasted searches, budgets running dry, stock running low. So I automated that part of the job. That's Rocco.",
  photo: "/veen.jpg",
};

/** The photo's URL when the file is in public/, otherwise null (the page shows a round "V"). */
export const photoUrl = (dir = join(process.cwd(), "public")) => (existsSync(join(dir, FOUNDER.photo.slice(1))) ? FOUNDER.photo : null);
