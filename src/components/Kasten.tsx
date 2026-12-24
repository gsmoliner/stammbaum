import type { ReactNode } from "react";

/** Abschnitt einer Seite mit Überschrift. */
export function Kasten({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="mb-3 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}
