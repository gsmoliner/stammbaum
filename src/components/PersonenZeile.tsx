import type { ReactNode } from "react";
import { Link } from "react-router";
import { Bildnis } from "@/components/Bildnis";
import { kurzName, lebensjahre } from "@/model/abfragen";
import type { Person } from "@/model/typen";

/** Antippbare Zeile mit Bild, Name und Lebensjahren, `ende` steht ganz rechts. */
export function PersonenZeile({ person, zusatz, ziel, ende }: { person: Person; zusatz?: ReactNode; ziel?: string; ende?: ReactNode }) {
  return (
    <Link
      to={ziel ?? `/person/${person.id}`}
      className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 kompakt:min-h-12 kompakt:py-1 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Bildnis person={person} />
      <PersonenAngaben person={person} zusatz={zusatz} />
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
        {lebensjahre(person)}
      </span>
    </span>
  );
}
