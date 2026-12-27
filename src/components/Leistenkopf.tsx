import type { ReactNode } from "react";

/** Überschrift mit den Knöpfen zum Hinzufügen: am PC in einer Zeile, am Handy stehen die Knöpfe unter dem Inhalt des Rasters. */
export function Leistenkopf({ titel, knoepfe }: { titel?: string; knoepfe: ReactNode }) {
  if (!titel) return knoepfe && <div className="order-last">{knoepfe}</div>;
  return (
    <div className="contents lg:flex lg:flex-wrap lg:items-center lg:justify-between lg:gap-x-4 lg:gap-y-2">
      <h2 className="text-2xl font-semibold lg:text-xl">{titel}</h2>
      {knoepfe && <div className="max-lg:order-last">{knoepfe}</div>}
    </div>
  );
}
