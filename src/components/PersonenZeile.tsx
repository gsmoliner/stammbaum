import { useContext, type ReactNode } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import type { Person } from "@/model/typen";
import { StandKontext } from "@/stand/kontext";

const ZEILE = "flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 kompakt:min-h-12 kompakt:py-1 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring";

/** Antippbare Zeile mit Bild, Name und Lebensjahren, `ende` steht ganz rechts. */
export function PersonenZeile({ person, zusatz, ziel, ende }: { person: Person; zusatz?: ReactNode; ziel?: string; ende?: ReactNode }) {
  // Beim Einlesen gibt es noch keinen geöffneten Stammbaum.
  const mitbauen = useContext(StandKontext)?.mitbauen;
  const marke = mitbauen?.eigene.has(person.id) && mitbauen.marke(person.id);
  if (marke && !mitbauen?.weiter) {
    return (
      <button type="button" onClick={() => mitbauen!.zeige(person.id)} className={cn(ZEILE, "w-full cursor-pointer border-2 border-dashed border-baumlinie text-left")}>
        <Bildnis person={person} />
        <PersonenAngaben person={person} zusatz={marke} />
      </button>
    );
  }
  return (
    <Link to={ziel ?? `/person/${person.id}`} className={cn(ZEILE, marke && "border-2 border-dashed border-baumlinie")}>
      <Bildnis person={person} />
      <PersonenAngaben person={person} zusatz={marke ? <>{zusatz}{zusatz && " · "}{marke}</> : zusatz} />
      {ende}
    </Link>
  );
}

export function PersonenAngaben({ person, zusatz }: { person: Person; zusatz?: ReactNode }) {
  return (
    <span className="min-w-0">
      <span className="block font-serif text-lg leading-snug font-semibold">{kurzName(person)}</span>
      <span className="block leading-snug text-muted-foreground">
        {zusatz}
        {zusatz && lebensjahre(person) && " · "}
        <span className="whitespace-nowrap">{lebensjahre(person)}</span>
      </span>
    </span>
  );
}
