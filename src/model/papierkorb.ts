import { kurzName, partnerIds } from "@/model/abfragen";
import type { Urheber } from "@/model/bearbeiten";
import { holeFotoZurueck, type GeloeschtesFoto } from "@/model/fotos";
import type { Familie, Hof, PapierkorbEintrag, Person, Stammbaum } from "@/model/typen";

const TAGE = 30;
const LAENGSTER_VERLAUF = 2000;

const ablauf = (e: PapierkorbEintrag) => new Date(e.geloescht).getTime() + TAGE * 86_400_000;

/** Einträge, die sich noch wiederherstellen lassen, neueste zuerst. */
export function offenerPapierkorb(baum: Stammbaum, jetzt: string): PapierkorbEintrag[] {
  return baum.papierkorb.filter((e) => ablauf(e) > new Date(jetzt).getTime()).reverse();
}

export function tageUebrig(eintrag: PapierkorbEintrag, jetzt: string): number {
  return Math.max(1, Math.ceil((ablauf(eintrag) - new Date(jetzt).getTime()) / 86_400_000));
}

/** Entfernt Abgelaufenes. Läuft bei jeder Änderung mit, damit bloßes Öffnen nie etwas speichert. */
export function raeumeAuf(baum: Stammbaum, jetzt: string): Stammbaum {
  const papierkorb = baum.papierkorb.filter((e) => ablauf(e) > new Date(jetzt).getTime());
  if (papierkorb.length === baum.papierkorb.length && baum.verlauf.length <= LAENGSTER_VERLAUF) return baum;
  return { ...baum, papierkorb, verlauf: baum.verlauf.slice(-LAENGSTER_VERLAUF) };
}

type GeloeschtePerson = { person: Person; familien: (Familie | undefined)[] };

export function eintragName(baum: Stammbaum, { art, daten }: PapierkorbEintrag): string {
  if (art === "person") return kurzName((daten as GeloeschtePerson).person);
  if (art === "hof") return `Hof ${(daten as Hof).name}`;
  if (art === "familie") {
    const familie = daten as Familie;
    const namen = [...partnerIds(familie), ...familie.kinderIds].flatMap((id) => baum.personen[id] ?? []).map(kurzName);
    return `Verbindung ${namen.join(" und ") || "ohne Personen"}`;
  }
  const { medium } = daten as GeloeschtesFoto;
  return `${medium.dokument ? "Dokument" : "Foto"} ${medium.titel ?? medium.dateiname}`;
}

/** Holt eine Person samt ihren Verknüpfungen oder eine gelöste Familie zurück. */
export function stelleWiederHer(baum: Stammbaum, eintrag: PapierkorbEintrag, urheber: Urheber): Stammbaum {
  if (eintrag.art === "hof") {
    const hof = eintrag.daten as Hof;
    const wieder = { ...hof, rev: hof.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von, medienIds: hof.medienIds.filter((m) => m in baum.medien) };
    return {
      ...baum,
      meta: { ...baum.meta, geaendert: urheber.zeit },
      hoefe: { ...baum.hoefe, [hof.id]: wieder },
      papierkorb: baum.papierkorb.filter((e) => e !== eintrag),
    };
  }
  const personen = { ...baum.personen };
  const familien = { ...baum.familien };
  let { medien, hoefe } = baum;
  if (eintrag.art === "person") {
    const { person, familien: fruehere } = eintrag.daten as GeloeschtePerson;
    const { id } = person;
    const wieder = { ...person, rev: person.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von, familienIds: [] };
    delete wieder.elternFamilieId;
    personen[id] = wieder;
    for (const f of fruehere) if (f) verbinde(personen, familien, f, urheber, id);
  } else if (eintrag.art === "familie") {
    verbinde(personen, familien, eintrag.daten as Familie, urheber);
  } else {
    const foto = eintrag.daten as GeloeschtesFoto;
    const mit = holeFotoZurueck(baum, foto, urheber);
    Object.assign(personen, mit.personen);
    medien = mit.medien;
    hoefe = mit.hoefe;
  }
  return {
    ...baum,
    medien,
    ...(hoefe && { hoefe }),
    meta: { ...baum.meta, geaendert: urheber.zeit },
    personen,
    familien,
    papierkorb: baum.papierkorb.filter((e) => e !== eintrag),
  };
}

/**
 * Setzt eine frühere Familie wieder ein. Gibt es sie noch, kommt nur `personId` zurück. Was inzwischen anders
 * verknüpft wurde, bleibt, wie es ist.
 */
function verbinde(
  personen: Record<string, Person>,
  familien: Record<string, Familie>,
  frueher: Familie,
  urheber: Urheber,
  personId?: string,
) {
  const jetzt = familien[frueher.id];
  const basis: Familie = jetzt ? { ...jetzt } : { ...frueher, partner1Id: undefined, partner2Id: undefined, kinderIds: [] };
  const neu = { ...basis, rev: basis.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
  const kommt = (id: string) => id in personen && (!jetzt || id === personId);

  const partner: string[] = [];
  for (const feld of ["partner1Id", "partner2Id"] as const) {
    const id = frueher[feld];
    if (!id || !kommt(id) || partnerIds(neu).includes(id)) continue;
    const frei = !neu[feld] ? feld : (["partner1Id", "partner2Id"] as const).find((f) => !neu[f]);
    if (!frei) continue;
    neu[frei] = id;
    partner.push(id);
  }
  const kinder = frueher.kinderIds.filter((id) => kommt(id) && !personen[id]!.elternFamilieId);
  for (const id of kinder) {
    // Hinter das nächste ältere Geschwister, das noch da ist.
    const davor = frueher.kinderIds.slice(0, frueher.kinderIds.indexOf(id)).reverse().find((k) => neu.kinderIds.includes(k));
    const stelle = davor ? neu.kinderIds.indexOf(davor) + 1 : 0;
    neu.kinderIds = [...neu.kinderIds.slice(0, stelle), id, ...neu.kinderIds.slice(stelle)];
  }
  if (partnerIds(neu).length + neu.kinderIds.length < 2) return;
  for (const feld of ["partner1Id", "partner2Id"] as const) if (!neu[feld]) delete neu[feld];
  familien[neu.id] = neu;
  const fasseAn = (id: string, felder: Partial<Person>) => {
    const p = personen[id]!;
    personen[id] = { ...p, ...felder, rev: p.rev + 1, geaendert: urheber.zeit, geaendertVon: urheber.von };
  };
  for (const id of partner) fasseAn(id, { familienIds: [...personen[id]!.familienIds, neu.id] });
  for (const id of kinder) fasseAn(id, { elternFamilieId: neu.id });
}
