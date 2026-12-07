/**
 * A minimal PDF writer (no dependency): pages of text lines in Helvetica / Helvetica-Bold, an optional colour bar and
 * simple rules. Enough for the weekly client report. Text is reduced to WinAnsi-safe ASCII (arrows, dashes and
 * bullets are replaced), so any name prints.
 */
export interface PdfLine { text: string; size?: number; bold?: boolean; gap?: number; color?: [number, number, number]; rule?: boolean }

const W = 595, H = 842, M = 48; // A4 in points
const ascii = (s: string) => s
  .replace(/[→⟶]/g, "->").replace(/[←]/g, "<-").replace(/[–—]/g, "-").replace(/[·•]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  .replace(/…/g, "...").replace(/[^\x20-\x7e]/g, "");
const esc = (s: string) => ascii(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

/** Wrap one line to the page width (Helvetica averages ~0.5 em per character). */
function wrap(text: string, size: number): string[] {
  const max = Math.max(10, Math.floor((W - 2 * M) / (size * 0.5)));
  const out: string[] = [];
  let cur = "";
  for (const w of ascii(text).split(/\s+/)) {
    if ((cur + " " + w).trim().length > max) { if (cur) out.push(cur); cur = w.length > max ? w.slice(0, max) : w; }
    else cur = (cur + " " + w).trim();
  }
  if (cur) out.push(cur);
  return out.length ? out : [""];
}

export function makePdf(lines: PdfLine[], o: { bar?: [number, number, number]; footer?: string } = {}): Buffer {
  const pages: string[] = [];
  let ops: string[] = [];
  let y = H - M;
  const startPage = () => {
    ops = [];
    if (o.bar) ops.push(`${o.bar.map((c) => (c / 255).toFixed(3)).join(" ")} rg 0 ${H - 12} ${W} 12 re f`);
    y = H - M;
  };
  const endPage = () => {
    if (o.footer) ops.push(`BT /F1 8 Tf 0.45 0.45 0.45 rg ${M} 24 Td (${esc(o.footer)} - page ${pages.length + 1}) Tj ET`);
    pages.push(ops.join("\n"));
  };
  startPage();
  for (const l of lines) {
    const size = l.size ?? 10;
    if (l.rule) { if (y < M + 20) { endPage(); startPage(); } ops.push(`0.85 0.85 0.85 RG 0.5 w ${M} ${y} m ${W - M} ${y} l S`); y -= 10; continue; }
    y -= l.gap ?? 0;
    for (const t of wrap(l.text, size)) {
      if (y < M + size) { endPage(); startPage(); }
      const c = l.color ?? [20, 20, 20];
      ops.push(`BT /${l.bold ? "F2" : "F1"} ${size} Tf ${c.map((v) => (v / 255).toFixed(3)).join(" ")} rg ${M} ${y - size} Td (${esc(t)}) Tj ET`);
      y -= size * 1.35;
    }
  }
  endPage();

  // Objects: 1 catalog, 2 pages, 3 F1, 4 F2, then a page + content stream per page.
  const objs: string[] = [];
  const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ");
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((c, i) => {
    const p = 5 + i * 2;
    objs[p] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${p + 1} 0 R >>`;
    objs[p + 1] = `<< /Length ${Buffer.byteLength(c, "latin1")} >>\nstream\n${c}\nendstream`;
  });
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) { offsets[i] = Buffer.byteLength(out, "latin1"); out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
