import { bisher, trageEin, trageSicherEin, FELDER, type Feld, type Personenantwort, type Vorschlag } from "@/model/ergaenzung";
import { EIGENE_FAMILIE, fehlendeEltern, neuePerson, verknuepfe, verknuepfeGeschwister } from "@/model/bearbeiten";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { ROLLEN, verwandteAls, type NochJemand } from "@/model/nochjemand";
import { gleicherVorname } from "@/model/suche";
import type { Person, Stammbaum } from "@/model/typen";

/** Was ein Gast über den Familien-Link geschickt hat. Liegt nur auf seinem Gerät, damit er es gleich sieht. */
export interface Beitrag {
  /** Kennung des Briefs; steht sie im Link unter `erledigt`, ist entschieden. */
  brief: string;
  zeit: string;
  personId: string;
  angaben: Personenantwort;
  /** Nur eine Nachricht, sonst nichts. */
  hinweis?: string;
  /** Kleine Vorschaubilder als Daten-Adressen. */
  bilder?: string[];
}

/** Wer hat was beigetragen, für „Neu in der Familie“. */
export interface Neuigkeit {
  zeit: string;
  von: string;
  personId: string;
  /** Nur die Art der Angabe, nie der Wert. */
  was: string[];
}

/** So lange wartet ein Eintrag höchstens gestrichelt; danach hat ihn wohl niemand übernommen. */
export const WARTET_HOECHSTENS = 60 * 24 * 60 * 60 * 1000;

export const nochOffene = (beitraege: Beitrag[], erledigt: readonly string[] = [], jetzt = Date.now()): Beitrag[] =>
  beitraege.filter((b) => !erledigt.includes(b.brief) && Date.parse(b.zeit) + WARTET_HOECHSTENS > jetzt);

/**
 * Zeichnet Vorgeschlagenes in eine Kopie des Stammbaums, nur für die Ansicht des Gasts. Kennungen bleiben bei jedem
 * Aufruf gleich. Wer inzwischen wirklich eingetragen ist, kommt nicht noch einmal.
 */
export function mitEigenen(baum: Stammbaum, beitraege: Beitrag[]): { baum: Stammbaum; eigene: Map<string, Beitrag> } {
  const eigene = new Map<string, Beitrag>();
  let stand = baum;
  for (const b of beitraege) {
    b.angaben.nochJemand.forEach((n, i) => {
      const person = stand.personen[b.personId];
      if (!person) return;
      const { art, geschlecht } = ROLLEN[n.rolle];
      if (art === "elternteil" ? !fehlendeEltern(stand, person).includes(n.rolle as "vater" | "mutter") : verwandteAls(baum, baum.personen[b.personId]!, art).some((p) => gleicherVorname(p.vorname, n.vorname))) return;
      const wer = { von: "", zeit: b.zeit };
      const geburt = trageEin([], "geburt", { datum: leseDatum(n.geburt) });
      const ereignisse = (n.verstorben ? trageSicherEin : trageEin)(geburt, "tod", { datum: leseDatum(n.tod) });
      const neu: Person = { ...neuePerson({ vorname: n.vorname, nachname: n.nachname, geschlecht, ereignisse }, wer), id: `eigen-${b.brief}-${i}` };
      const familieId = n.andere ? EIGENE_FAMILIE : n.familieId && stand.familien[n.familieId] ? n.familieId : person.familienIds.length === 1 ? person.familienIds[0] : undefined;
      stand =
        art === "geschwister" ? verknuepfeGeschwister(stand, person.id, neu, wer)
        : verknuepfe(stand, person.id, neu, art === "elternteil" ? (n.rolle as "vater" | "mutter") : art, wer, art === "kind" ? familieId : undefined);
      eigene.set(neu.id, b);
    });
  }
  return { baum: stand, eigene };
}

const name = (z: { vorname: string; nachname: string }) => [z.vorname, z.nachname].filter(Boolean).join(" ");
const wann = (text: string) => { const d = leseDatum(text); return d && zeigeDatum(d); };
const nochJemandText = (n: NochJemand) => [`${ROLLEN[n.rolle].name}: ${name(n) || "ohne Namen"}`, n.geburt && `* ${wann(n.geburt)}`, n.tod ? `† ${wann(n.tod)}` : n.verstorben && "verstorben"].filter(Boolean).join(", ");

/** Ein Beitrag in kurzen Zeilen. Was inzwischen im Stammbaum steht, fällt weg. */
export function beitragszeilen(person: Person | undefined, { angaben, hinweis, bilder }: Beitrag): string[] {
  const felder = Object.entries(angaben.felder).flatMap(([f, w]) => {
    const feld = f as Feld;
    if (feld === "verstorben") return person && bisher(person, feld) ? [] : [FELDER[feld]];
    const wert = feld.endsWith("datum") ? (wann(w) ?? w) : w;
    return person && bisher(person, feld) === wert ? [] : [`${FELDER[feld]}: ${wert}`];
  });
  return [
    ...felder,
    ...angaben.ehen.flatMap((e) => {
      const scheidung = e.geschieden && ["Geschieden", [name(e) && `von ${name(e)}`, wann(e.scheidungsdatum ?? ""), e.scheidungsort].filter(Boolean).join(", ")].filter(Boolean).join(": ");
      const hochzeit = scheidung && !e.datum && !e.ort ? [] : [`Hochzeit: ${[name(e), wann(e.datum), e.ort].filter(Boolean).join(", ")}`];
      return [...hochzeit, ...(scheidung ? [scheidung] : [])];
    }),
    ...(angaben.nichtVerheiratet ? [`Nicht verheiratet mit ${name(angaben.nichtVerheiratet)}`] : []),
    ...angaben.kinder.map((k) => `Kind: ${[name(k), wann(k.datum), k.ort].filter(Boolean).join(", ")}`),
    ...angaben.nochJemand.map(nochJemandText),
    ...(bilder?.length ? [bilder.length === 1 ? "1 Foto" : `${bilder.length} Fotos`] : []),
    ...(hinweis ? [hinweis] : []),
  ];
}

/** Art jeder übernommenen Angabe, ohne den Wert. Wen Gäste nicht sehen, der zählt nicht. */
export function wasUebernommen(auswahl: { vorschlag: Vorschlag; verborgen?: boolean }[], fotos: number): string[] {
  const arten = auswahl.flatMap(({ vorschlag: v, verborgen }) =>
    v.art === "feld" ? [FELDER[v.feld]]
    : v.art === "ehe" ? ["Hochzeit"]
    : v.art === "scheidung" ? ["Scheidung"]
    : v.art === "unverheiratet" ? ["Nicht verheiratet"]
    : v.art === "name" ? ["Name nach der Hochzeit"]
    : v.art === "kind" ? ["Kind"]
    : verborgen ? []
    : [ROLLEN[v.wer.rolle].name],
  );
  return [...new Set(arten), ...(fotos ? [fotos === 1 ? "1 Foto" : `${fotos} Fotos`] : [])];
}

/** Nur zu Personen, die der Link zeigt. Von Lebenden, die nur mit Namen erscheinen, bleibt offen, was es war. */
export function neuigkeitenFuer(gezeigt: Stammbaum, alle: Neuigkeit[]): Neuigkeit[] {
  return alle.flatMap(({ zeit, von, personId, was }) => {
    const person = gezeigt.personen[personId];
    return person ? [{ zeit, von, personId, was: person.lebt || person.nurGeburt ? ["Angaben"] : was }] : [];
  });
}
