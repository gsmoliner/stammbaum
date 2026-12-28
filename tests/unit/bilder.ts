import type { Baumbild } from "@/model/baumlayout";
import { neuePerson, speicherePerson, verknuepfe } from "@/model/bearbeiten";
import { punkteAus } from "@/model/richtung";
import type { Stammbaum } from "@/model/typen";
import { baum, urheber } from "./muster";

/** Aus „vater+mutter: kind kind“ je Familie; „?“ für einen unbekannten Elternteil. */
export function familien(...zeilen: string[]): Stammbaum {
  let stand: Stammbaum = { ...baum, personen: {}, familien: {} };
  const person = (id: string) => stand.personen[id] ?? { ...neuePerson({ vorname: id, geschlecht: id[0] as "m" | "w" }, urheber), id };
  for (const zeile of zeilen) {
    const [paar, kinder] = zeile.split(": ") as [string, string?];
    const [a, b] = paar.split("+") as [string, string?];
    stand = speicherePerson(stand, person(a), urheber);
    if (b) stand = verknuepfe(stand, a, person(b), "partner", urheber);
    const familieId = b ? stand.personen[a]!.familienIds.at(-1)! : undefined;
    for (const kind of kinder?.split(" ") ?? []) stand = verknuepfe(stand, a, person(kind), "kind", urheber, familieId);
  }
  return stand;
}

/** Was in keinem Bild vorkommen darf: Kästchen übereinander, oder eine Linie zu Kindern läuft durch ein fremdes Kästchen. */
export function fehler({ kaesten, linien }: Baumbild, { breite, hoehe }: { breite: number; hoehe: number }): string[] {
  const alle: string[] = [];
  kaesten.forEach((a, i) => kaesten.slice(i + 1).forEach((b) => {
    if (Math.abs(a.x - b.x) < breite - 1 && Math.abs(a.y - b.y) < hoehe - 1) alle.push(`${a.schluessel} auf ${b.schluessel}`);
  }));
  for (const l of linien.filter((k) => k.art === "kind" || k.art === "offen")) {
    const punkte = punkteAus(l.pfad);
    // Die äußersten Stücke beginnen und enden in Kästchen, die dazugehören.
    punkte.slice(1).forEach((p, i) => {
      const q = punkte[i]!;
      for (const k of kaesten) {
        const drin = Math.max(p.x, q.x) > k.x - breite / 2 + 1 && Math.min(p.x, q.x) < k.x + breite / 2 - 1 && Math.max(p.y, q.y) > k.y - hoehe / 2 + 1 && Math.min(p.y, q.y) < k.y + hoehe / 2 - 1;
        const eigenes = [punkte[0]!, punkte.at(-1)!].some((e) => Math.abs(e.x - k.x) < breite / 2 && Math.abs(e.y - k.y) <= hoehe / 2 + 1);
        if (drin && !eigenes) alle.push(`${l.schluessel} durch ${k.schluessel}`);
      }
    });
  }
  return alle;
}
