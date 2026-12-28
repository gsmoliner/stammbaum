import { ereignis, lebtVielleicht, partnerIds } from "@/model/abfragen";
import { hindernisFuerGaeste } from "@/model/dokumente";
import { elternangabenFuerGaeste } from "@/model/elternart";
import { hauptfoto } from "@/model/fotos";
import { pruefeLink } from "@/model/kirchenbuch";
import { leererStammbaum } from "@/model/leer";
import { spaetererName, verbundenMit } from "@/model/namen";
import { ortsschluessel } from "@/model/orte";
import { titelVon } from "@/model/titel";
import { ohneVerborgene } from "@/model/verborgen";
import { gleicheAn } from "@/model/zusammenfuehren";
import type { Basis, Ereignis, Familie, Medium, Namensaenderung, Person, Stammbaum } from "@/model/typen";

// Wer wann bearbeitet hat (E-Mail-Adressen!) und alte Kennungen gehen niemanden etwas an.
const basis = (d: Basis): Basis => ({ id: d.id, rev: 1, geaendert: "", geaendertVon: "" });

/**
 * Nur aufzählen, was hinausdarf: Ein neues Feld im Datenmodell bleibt so von selbst privat. Todesursachen,
 * Telefonnummern und Notizen fehlen, weil darin Krankheiten oder Angaben über Lebende stehen können.
 */
const ereignisse = (alle: Ereignis[]): Ereignis[] =>
  alle
    .filter((e) => e.art !== "sonstiges")
    .map(({ id, art, datum, zeit, ort, adresse, alter, paten }) => ohneLeere({ id, art, datum, zeit, ort, adresse, alter, paten }));

function ohneLeere<T extends object>(d: T): T {
  return Object.fromEntries(Object.entries(d).filter(([, wert]) => wert !== undefined)) as T;
}

/** Was Gäste von Lebenden sehen: nur den Namen samt Foto, dazu Lebensdaten, oder auch Freigegebenes. */
export type Lebende = "name" | "daten" | "alles";

export interface Gastregeln {
  /** Fehlt bei älteren Links: „name“. */
  lebende?: Lebende;
  /** Zu „name“ auch das Geburtsdatum. Eigenes Feld, damit eine ältere, noch offene Fassung der App weniger zeigt und nicht mehr. */
  geburtstage?: true;
  /** Lebende, von denen immer nur Name, Foto und Verwandtschaft erscheinen. */
  ausgenommen?: string[];
}

/** Ob der Link überhaupt Geburtsdaten von Lebenden zeigt. */
export const zeigtGeburtstage = ({ lebende = "name", geburtstage }: Gastregeln): boolean => !!geburtstage || lebende !== "name";

/** Bei welcher Stufe der Link diese Person zeigt; bei Verstorbenen `undefined`. */
export function stufeFuer(person: Person, { lebende = "name", ausgenommen = [] }: Gastregeln, jahr?: number): Lebende | undefined {
  if (!lebtVielleicht(person, jahr)) return undefined;
  return ausgenommen.includes(person.id) ? "name" : lebende;
}

/** Geburtsdatum ohne Ort. Frei Geschriebenes bleibt weg, darin könnte mehr stehen. */
function nurGeburtsdatum(p: Person, { geburtstage, ausgenommen = [] }: Gastregeln): Ereignis[] {
  const e = geburtstage && !ausgenommen.includes(p.id) ? ereignis(p, "geburt") : undefined;
  return e?.datum && e.datum.art !== "freitext" ? [{ id: e.id, art: e.art, datum: e.datum }] : [];
}

/** Nur Tag und Ort: Uhrzeit, Adresse und Paten braucht bei Lebenden niemand. */
const nurTagUndOrt = (e: Ereignis | undefined): Ereignis[] => (e ? [ohneLeere({ id: e.id, art: e.art, datum: e.datum, ort: e.ort })] : []);

/** Von Adoptiv-, Stief- und Pflegeeltern erfahren Gäste nur, wenn niemand der Beteiligten mehr lebt. */
function ohneAngabenUeberLebende(baum: Stammbaum, lebend: ReadonlySet<string>): Stammbaum {
  const personen = Object.fromEntries(Object.entries(baum.personen).map(([id, p]) => [id, elternangabenFuerGaeste(baum, p, (x) => lebend.has(x))]));
  if (Object.entries(personen).every(([id, p]) => p === baum.personen[id])) return baum;
  // Ein Paar, das nur über das zweite Elternpaar eines Kindes da war, bliebe sonst als Rätsel stehen.
  return { ...baum, ...gleicheAn(personen, { ...baum.familien }, baum.medien) };
}

/**
 * Was der Familien-Link zeigt. Von Lebenden nur Name, ein Foto und die Verwandtschaft, außer `regeln` erlaubt mehr; von
 * Verstorbenen alles bis auf Krankheiten; Lebensgeschichten nur, wenn sie in `geschichten` einzeln freigegeben sind.
 */
export function auszug(ganzer: Stammbaum, geschichten: ReadonlySet<string>, jahr?: number, regeln: Gastregeln = {}): Stammbaum {
  const sichtbar = ohneVerborgene(ganzer);
  const lebend = new Set(Object.values(sichtbar.personen).filter((p) => lebtVielleicht(p, jahr)).map((p) => p.id));
  const baum = ohneAngabenUeberLebende(sichtbar, lebend);
  // Nur einzeln freigegebene, und nie eines, das auch zu jemand Lebendem gehört.
  const freie = (ids: string[] = []) => {
    const frei = ids.filter((id) => baum.medien[id]?.dokument?.frei && !hindernisFuerGaeste(baum, baum.medien[id], jahr));
    return frei.length ? frei : undefined;
  };
  /** Von Lebenden nur der heutige Name: Anlass und Datum erzählen von Heirat, Scheidung oder Adoption. */
  const namen = (p: Person): Namensaenderung[] | undefined => {
    if (!p.namen) return undefined;
    if (lebend.has(p.id)) {
      const heute = spaetererName(p);
      return heute ? [{ id: "heute", name: heute }] : undefined;
    }
    const mitLebendem = verbundenMit(p, baum.familien, (id) => lebend.has(id));
    return p.namen.map(({ id, name, anlass, datum }) =>
      mitLebendem && anlass !== "schreibweise" ? { id, name } : ohneLeere({ id, name, anlass, datum }),
    );
  };
  const personen: Record<string, Person> = {};
  for (const p of Object.values(baum.personen)) {
    const name = {
      ...basis(p),
      vorname: p.vorname,
      nachname: p.nachname,
      vulgoname: p.vulgoname,
      rufname: p.rufname,
      weitereNamen: p.weitereNamen,
      namen: namen(p),
      geschlecht: p.geschlecht,
      elternFamilieId: p.elternFamilieId,
      weitereElternFamilieId: p.weitereElternFamilieId,
      elternArt: p.elternArt,
      familienIds: p.familienIds,
    };
    const foto = hauptfoto(p);
    const geburt = nurGeburtsdatum(p, regeln);
    personen[p.id] = ohneLeere<Person>(
      lebend.has(p.id)
        ? {
            ...name,
            medienIds: foto ? [foto] : [],
            hauptfotoId: foto,
            ...(stufeFuer(p, regeln, jahr) === "name"
              ? geburt.length ? { nurGeburt: true, ereignisse: geburt } : { lebt: true, ereignisse: [] }
              : { beruf: p.beruf, ereignisse: nurTagUndOrt(ereignis(p, "geburt")) }),
            notiz: stufeFuer(p, regeln, jahr) === "alles" && geschichten.has(p.id) ? p.notiz : undefined,
          }
        : {
            ...name,
            titel: p.titel,
            beruf: p.beruf,
            berufVon: p.berufVon,
            berufBis: p.berufBis,
            hobby: p.hobby,
            ausbildung: p.ausbildung,
            religion: p.religion,
            ereignisse: ereignisse(p.ereignisse),
            medienIds: p.medienIds,
            hauptfotoId: p.hauptfotoId,
            dokumentIds: freie(p.dokumentIds),
            kirchenbuch: p.kirchenbuch?.filter((k) => pruefeLink(k.link)).map(({ id, link, titel }) => ohneLeere({ id, link, titel })),
            notiz: geschichten.has(p.id) ? p.notiz : undefined,
          },
    );
  }

  const familien = Object.fromEntries(
    Object.values(baum.familien).map((f) => {
      const paar = partnerIds(f);
      return [f.id, ohneLeere<Familie>({
        ...basis(f),
        partner1Id: f.partner1Id,
        partner2Id: f.partner2Id,
        kinderIds: f.kinderIds,
        unverheiratet: paar.some((id) => lebend.has(id)) ? undefined : f.unverheiratet,
        ereignisse: !paar.some((id) => lebend.has(id)) ? ereignisse(f.ereignisse)
          // Eine Hochzeit verrät etwas über beide.
          : paar.some((id) => baum.personen[id] && stufeFuer(baum.personen[id], regeln, jahr) === "name") ? []
          // Ohne die Scheidung sähen Geschiedene weiter verheiratet aus; dann lieber gar nichts dazu.
          : ereignis(f, "scheidung") ? []
          : nurTagUndOrt(ereignis(f, "heirat")),
      })];
    }),
  );

  const gezeigt = Object.values(personen).flatMap((p) => [...p.medienIds, ...(p.dokumentIds ?? [])]);
  const mitLebenden = new Set(Object.values(baum.personen).filter((p) => lebend.has(p.id)).flatMap((p) => p.medienIds));
  const medien: Record<string, Medium> = {};
  for (const id of gezeigt) {
    const m = baum.medien[id];
    // Dateiname und Titel können Namen und Anlässe von Lebenden nennen.
    if (m) medien[id] = ohneLeere({ ...basis(m), dateiname: "", ...(m.dokument && { dokument: m.dokument }), ...(!mitLebenden.has(id) && { titel: m.titel, datum: m.datum }) });
  }

  const alle = [...Object.values(personen), ...Object.values(familien)].flatMap((d) => d.ereignisse);
  const benutzt = new Set(alle.flatMap((e) => (e.ort ? ortsschluessel(e.ort) : [])));
  return {
    ...leererStammbaum(titelVon(baum), ""),
    meta: ohneLeere({ titel: titelVon(baum), stammpersonId: baum.meta.stammpersonId, erstellt: "", geaendert: "" }),
    personen,
    familien,
    medien,
    orte: Object.fromEntries(Object.entries(baum.orte).filter(([schluessel]) => benutzt.has(schluessel))),
  };
}
