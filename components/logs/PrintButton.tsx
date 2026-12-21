"use client";

/** Print / save as PDF (the browser's own print dialog). */
export function PrintButton() {
  return <button className="btn small" onClick={() => window.print()}>Print or save as PDF</button>;
}
