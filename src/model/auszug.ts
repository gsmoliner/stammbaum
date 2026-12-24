import { lebtVielleicht, partnerIds } from "@/model/abfragen";
import { hindernisFuerGaeste } from "@/model/dokumente";
import { hauptfoto } from "@/model/fotos";
import { leererStammbaum } from "@/model/leer";
import { ortsschluessel } from "@/model/orte";
import type { Basis, Ereignis, Familie, Medium, Person, Stammbaum } from "@/model/typen";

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

/**
 * Was der Familien-Link zeigt. Von Lebenden nur Name, ein Foto und die Verwandtschaft; von Verstorbenen alles bis auf
 * Krankheiten; Lebensgeschichten nur, wenn sie in `geschichten` einzeln freigegeben sind.
 */
export function auszug(baum: Stammbaum, geschichten: ReadonlySet<string>, jahr?: number): Stammbaum {
  const lebend = new Set(Object.values(baum.personen).filter((p) => lebtVielleicht(p, jahr)).map((p) => p.id));
  // Nur einzeln freigegebene, und nie eines, das auch zu jemand Lebendem gehört.
  const freie = (ids: string[] = []) => {
    const frei = ids.filter((id) => baum.medien[id]?.dokument?.frei && !hindernisFuerGaeste(baum, baum.medien[id], jahr));
    return frei.length ? frei : undefined;
  };
  const personen: Record<string, Person> = {};
  for (const p of Object.values(baum.personen)) {
    const name = {
      ...basis(p),
      vorname: p.vorname,
      nachname: p.nachname,
      rufname: p.rufname,
      weitereNamen: p.weitereNamen,
      geschlecht: p.geschlecht,
      elternFamilieId: p.elternFamilieId,
      familienIds: p.familienIds,
    };
    const foto = hauptfoto(p);
    personen[p.id] = ohneLeere<Person>(
      lebend.has(p.id)
        ? { ...name, lebt: true, ereignisse: [], medienIds: foto ? [foto] : [], hauptfotoId: foto }
        : {
            ...name,
            titel: p.titel,
            beruf: p.beruf,
            ausbildung: p.ausbildung,
            religion: p.religion,
            ereignisse: ereignisse(p.ereignisse),
            medienIds: p.medienIds,
            hauptfotoId: p.hauptfotoId,
            dokumentIds: freie(p.dokumentIds),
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
        ereignisse: paar.some((id) => lebend.has(id)) ? [] : ereignisse(f.ereignisse),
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
    ...leererStammbaum(baum.meta.titel, ""),
    meta: ohneLeere({ titel: baum.meta.titel, stammpersonId: baum.meta.stammpersonId, erstellt: "", geaendert: "" }),
    personen,
    familien,
    medien,
    orte: Object.fromEntries(Object.entries(baum.orte).filter(([schluessel]) => benutzt.has(schluessel))),
  };
}
