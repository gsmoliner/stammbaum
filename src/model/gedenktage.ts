import { alterText, ereignis, kurzName, partnerIds } from "@/model/abfragen";
import type { Datum, Person, Stammbaum } from "@/model/typen";

export interface Gedenktag {
  id: string;
  art: "geburt" | "heirat" | "tod";
  /** Bei einer Hochzeit das Paar. */
  personen: Person[];
  /** 0 = heute, 1 = morgen. */
  inTagen: number;
  tag: Date;
  jahre: number;
}

const TAG = 86_400_000;

/** Geburts-, Hochzeits- und Todestage von heute an, `tage` weit voraus. Nur vollständige, genaue Daten zählen. */
export function gedenktage(baum: Stammbaum, tage: number, jetzt = new Date()): Gedenktag[] {
  // Mit UTC rechnen, sonst fehlt oder verdoppelt sich ein Tag bei der Zeitumstellung.
  const heute = Date.UTC(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate());
  const gefunden: Gedenktag[] = [];
  const pruefe = (id: string, art: Gedenktag["art"], personen: Person[], datum: Datum | undefined) => {
    const { j, m, t } = datum?.art === "genau" && datum.von ? datum.von : {};
    if (!j || !m || !t) return;
    for (const jahr of [jetzt.getFullYear(), jetzt.getFullYear() + 1]) {
      // Der 29. Februar rückt in anderen Jahren auf den 1. März.
      const tag = Date.UTC(jahr, m - 1, t);
      const inTagen = (tag - heute) / TAG;
      if (inTagen >= 0 && inTagen <= tage && jahr > j) gefunden.push({ id: `${id} ${art}`, art, personen, inTagen, tag: new Date(tag), jahre: jahr - j });
    }
  };
  for (const p of Object.values(baum.personen)) {
    pruefe(p.id, "geburt", [p], ereignis(p, "geburt")?.datum);
    pruefe(p.id, "tod", [p], ereignis(p, "tod")?.datum);
  }
  for (const f of Object.values(baum.familien)) {
    if (ereignis(f, "scheidung")) continue;
    const paar = partnerIds(f).flatMap((id) => baum.personen[id] ?? []);
    if (paar.length) pruefe(f.id, "heirat", paar, ereignis(f, "heirat")?.datum);
  }
  return gefunden.sort((a, b) => a.inTagen - b.inTagen || kurzName(a.personen[0]!).localeCompare(kurzName(b.personen[0]!), "de"));
}

export function gedenktext({ art, personen, jahre }: Gedenktag): string {
  const vor = jahre === 1 ? "vor 1 Jahr" : `vor ${jahre} Jahren`;
  if (art === "heirat") return `${vor} geheiratet`;
  if (art === "tod") return `${vor} gestorben`;
  // „Lebt“ heißt hier: kein Todeseintrag und ein mögliches Alter, siehe `alterText`.
  const lebt = !ereignis(personen[0]!, "tod") && alterText(personen[0]!);
  return lebt ? `${jahre}. Geburtstag` : `${vor} geboren`;
}
