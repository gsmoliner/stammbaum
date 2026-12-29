import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Abschnitt einer Seite mit Überschrift. Den Abstand nach oben ändert `className`, etwa in einem Raster. */
export function Kasten({ titel, className, children }: { titel: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={titel} className={cn("mt-6 min-w-0 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4", className)}>
      <h2 className="mb-3 text-2xl font-semibold">{titel}</h2>
      {children}
    </section>
  );
}
