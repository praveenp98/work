"use client";

/** Opens the browser's print dialog (the kit page has a print stylesheet: one clean document, no app chrome). */
export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return <button type="button" className="btn ghost small" onClick={() => window.print()}>{label}</button>;
}
