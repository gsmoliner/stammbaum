import { elternVon, familienVon, geschwisterVon, kinderVon, partnerIn } from "@/model/abfragen";
import type { Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";

interface Wuensche {
  /** Zuletzt angesehene Personen, neueste zuerst. */
  zuletzt?: readonly string[];
  /** Schon gewählt oder gerade zu sehen, daher kein sinnvoller Vorschlag. */
  ohne?: readonly string[];
  /** Sonst stehen die zuletzt angesehenen vor der Stammperson. */
  stammpersonZuerst?: boolean;
  passt?: (person: Person) => boolean;
  hoechstens?: number;
}

/** Wen ein leeres Suchfeld anbietet: zuletzt angesehene Personen, dann die Stammperson und ihre Familie, die nächsten zuerst. */
export function schlageVor(baum: Stammbaum, { zuletzt = [], ohne = [], stammpersonZuerst, passt = () => true, hoechstens = 8 }: Wuensche = {}): Person[] {
  const gewaehlt = new Set<Person>();
  const nimm = (p: Person | undefined) => {
    if (p && gewaehlt.size < hoechstens && !ohne.includes(p.id) && passt(p)) gewaehlt.add(p);
  };
  const stamm = baum.personen[startpersonId(baum) ?? ""];
  if (stammpersonZuerst) nimm(stamm);
  zuletzt.forEach((id) => nimm(baum.personen[id]));
  // Wächst beim Durchgehen: Passt aus der nächsten Familie niemand, kommen entferntere Verwandte dran.
  const umkreis = new Set(stamm ? [stamm] : []);
  for (const p of umkreis) {
    if (gewaehlt.size === hoechstens) break;
    nimm(p);
    naechste(baum, p).forEach((n) => umkreis.add(n));
  }
  return [...gewaehlt];
}

function naechste(baum: Stammbaum, p: Person): Person[] {
  const familien = familienVon(baum, p);
  return [
    ...familien.flatMap((f) => partnerIn(baum, f, p) ?? []),
    ...familien.flatMap((f) => kinderVon(baum, f)),
    ...elternVon(baum, p),
    ...geschwisterVon(baum, p).map((g) => g.person),
  ];
}
