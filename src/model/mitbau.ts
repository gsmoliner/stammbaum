import { elternVon, kurzName, partnerIds, partnerIn } from "@/model/abfragen";
import type { Beitrag } from "@/model/beitrag";
import type { Urheber } from "@/model/bearbeiten";
import { jetzigerWert, uebernimm, vorschlaege, type Vorschlag, type Ziel } from "@/model/ergaenzung";
import { fuegeFotosHinzu } from "@/model/fotos";
import { aehnliche, LEERE_PERSON, ROLLEN } from "@/model/nochjemand";
import type { Familie, Person, Stammbaum } from "@/model/typen";
import { beschreibe } from "@/model/vorschlagstext";
import { gleicheAn } from "@/model/zusammenfuehren";

/**
 * Mitbauen über den Mitbau-Link: Jede Sendung ist ein Brief, und spätere bauen auf früheren auf. Gast und Eigentümer
 * spielen sie mit derselben Funktion ab. Neue Personen behalten dabei ihre Kennung, auch nach dem Übernehmen; nur so
 * passt ein Brief, der an sie anschließt.
 */
export interface Mitbauer {
  id: string;
  /** Für wen der Link ist, etwa „Martin“. */
  name: string;
}

export type Entscheidung = "ja" | "nein";

export interface Sendung extends Omit<Beitrag, "bilder"> {
  quelle?: string;
  /** Je Angabe, was der Eigentümer schon entschieden hat. */
  entschieden?: Record<string, Entscheidung>;
}

export interface Punkt {
  /** Brief und Angabe darin. */
  id: string;
  brief: string;
  lokal: string;
  /** „neu“ füllt eine leere Stelle, „geaendert“ ersetzt etwas. */
  art: "person" | "neu" | "geaendert" | "foto" | "nachricht";
  /** Bei wem; kann selbst noch neu sein. */
  personId: string;
  /** Name dazu, wie er nach dem Übernehmen lautet. */
  bei: string;
  titel: string;
  text: string;
  alt?: string;
  woher?: string;
  vertraulich?: string;
  ziel?: string;
  ziele: Ziel[];
  /** Wer im Stammbaum schon dieselbe Person sein könnte. */
  aehnliche: Person[];
  /** Kennung der neuen Person, falls eine entsteht. */
  neuId?: string;
  /** Kennung des Mediums und des Bilds im Brief. */
  foto?: { id: string; imBrief: string };
  /** Geht nur zusammen mit diesen anderen. */
  braucht: string[];
  /** Mehrere Stellen kommen in Frage; der Eigentümer wählt. */
  unklar?: true;
  /** So nicht einzutragen, etwa bei einem dritten Elternteil. */
  unmoeglich?: true;
}

export interface Lauf {
  baum: Stammbaum;
  /** Was noch zu entscheiden ist. */
  punkte: Punkt[];
  /** Neue Personen und aus welchem Brief sie kommen. */
  neue: Map<string, string>;
  /** Vorgeschlagene, die es schon gab: Kennung im Brief → Person im Stammbaum. */
  gleich: Record<string, string>;
  /** Schließen an jemanden an, der nicht im Stammbaum steht. */
  verwaist: Sendung[];
}

interface Regeln {
  gleich?: Record<string, string>;
  /** Vom Eigentümer gewählte Stelle je Punkt. */
  wahl?: Record<string, string>;
  /** Nur diese Punkte wirklich eintragen. Ohne Angabe ist es eine Vorschau: Neue Personen kommen dazu, vorhandene bleiben unverändert. */
  nimm?: ReadonlySet<string>;
  wer?: Urheber;
}

const kennung = (vorsilbe: "p" | "f" | "m", brief: string, lokal: string) => `${vorsilbe}_${brief}_${lokal}`;
const REIHE = ["elternteil", "partner", "geschwister", "kind"];

/** Zuerst, woran anderes hängt. */
function rang(v: Vorschlag): number {
  if (v.art === "ehe") return 0;
  if (v.art === "name" || v.art === "scheidung" || v.art === "unverheiratet") return 1;
  return v.art === "nochJemand" ? 2 + REIHE.indexOf(ROLLEN[v.wer.rolle].art) : v.art === "kind" ? 6 : 7;
}

export function laufe(echt: Stammbaum, sendungen: Sendung[], { gleich = {}, wahl = {}, nimm, wer = { von: "", zeit: "" } }: Regeln = {}): Lauf {
  let stand = echt;
  const punkte: Punkt[] = [];
  const neue = new Map<string, string>();
  const zu = { ...gleich };
  /** Durch welchen Punkt eine Person oder Familie entstanden ist. */
  const durch = new Map<string, string>();

  const spiele = (s: Sendung) => {
    const personId = (Object.hasOwn(zu, s.personId) && zu[s.personId]) || s.personId;
    const anker = durch.get(s.personId);
    const { fotos, ...angaben } = s.angaben;
    const eheZu = new Map<string, { familieId?: string; punkt: string; neu: boolean }>();
    const basis = (lokal: string) => ({
      id: `${s.brief} ${lokal}`, brief: s.brief, lokal, personId, bei: kurzName(stand.personen[personId]!), ziele: [], aehnliche: [],
      ...(s.quelle && { woher: s.quelle }),
    });
    const offen = (lokal: string) => !s.entschieden?.[lokal];
    const merke = (p: Punkt) => {
      // In der Reihenfolge der Briefe und ohne Doppelte.
      punkte.push({ ...p, braucht: [...new Set(p.braucht)] });
    };

    const liste = vorschlaege(stand, stand.personen[personId]!, { ...angaben, fotos: [] }).sort((a, b) => rang(a) - rang(b));
    for (const v of liste) {
      const neuId = kennung("p", s.brief, v.id);
      if (!offen(v.id) || neuId in stand.personen) continue;
      const p: Punkt = { ...basis(v.id), art: "neu", titel: "", text: "", braucht: anker ? [anker] : [] };
      const { titel, neu } = beschreibe(v);
      Object.assign(p, { titel, text: neu });
      const person = stand.personen[personId]!;
      const ehe = (v.art === "name" || v.art === "scheidung") && v.zu ? eheZu.get(v.zu) : undefined;
      if (v.art !== "feld") {
        p.ziele = ehe ? [] : v.ziele;
        p.ziel = ehe ? ehe.familieId : (wahl[p.id] ?? v.ziele[0]?.wert);
        if (ehe?.neu) p.braucht.push(ehe.punkt);
        if (!p.ziel) p.unmoeglich = true;
        if (v.art === "scheidung" && v.unklar) p.unklar = true;
      }
      const [weg = "", rest = ""] = p.ziel?.split(":") ?? [];
      const legtAn = v.art === "nochJemand" ? weg.startsWith("neu") : (v.art === "ehe" || v.art === "kind") && weg === "neu";
      // An einer Familie oder Person, die selbst erst dazukommt.
      for (const id of [rest, v.art === "ehe" || v.art === "name" || v.art === "scheidung" || v.art === "unverheiratet" ? p.ziel : undefined]) if (id && durch.has(id)) p.braucht.push(durch.get(id)!);
      if (v.art === "nochJemand") {
        // Eine zweite Mutter kann stimmen, gehört aber angesehen, auch wenn sie ganz anders heißt.
        const { art, geschlecht } = ROLLEN[v.wer.rolle];
        const gleicherElternteil = art === "elternteil" ? elternVon(stand, person).filter((e) => e.geschlecht === geschlecht) : [];
        p.aehnliche = [...new Set([...v.aehnliche, ...gleicherElternteil])];
        const woher = v.wer.quelle || s.quelle;
        Object.assign(p, woher && { woher }, v.wer.vertraulich && { vertraulich: v.wer.vertraulich });
      } else if (legtAn && (v.art === "ehe" || v.art === "kind")) {
        const { vorname, nachname, geschlecht, datum } = v.art === "ehe" ? v.ehe : v.kind;
        const mann = v.art === "ehe" ? "partner" as const : "sohn" as const;
        const frau = v.art === "ehe" ? "partnerin" as const : "tochter" as const;
        p.aehnliche = (geschlecht === "m" ? [mann] : geschlecht === "w" ? [frau] : [mann, frau])
          .flatMap((rolle) => aehnliche(stand, person, { ...LEERE_PERSON, rolle, vorname, nachname, geburt: v.art === "kind" ? datum : "" }));
      }
      if (v.art === "nochJemand" || legtAn) p.art = "person";
      else {
        const alt = personId in echt.personen ? jetzigerWert(echt, echt.personen[personId]!, { vorschlag: v, ziel: p.ziel }) : undefined;
        if (alt) Object.assign(p, { art: "geaendert", alt });
      }
      if (legtAn) p.neuId = neuId;

      // Ein Name für jemanden, den es schon gibt: In der Vorschau bleibt er, wie er ist, und Vorhandenes gilt als Änderung.
      const familie = v.art === "name" && v.wessen === "partner" ? stand.familien[p.ziel ?? ""] : undefined;
      const partner = familie && partnerIn(stand, familie, person);
      const beiVorhandenem = !!partner && partner.id in echt.personen;
      if (beiVorhandenem && !(personId in echt.personen)) {
        const alt = jetzigerWert(stand, person, { vorschlag: v, ziel: p.ziel });
        if (alt) Object.assign(p, { art: "geaendert", alt });
      }

      const drin = nimm ? nimm.has(p.id) : legtAn || (!(personId in echt.personen) && !beiVorhandenem);
      if (p.unmoeglich) {
        merke(p);
        continue;
      }
      if (v.art === "nochJemand" && weg === "da" && (!nimm || drin)) {
        zu[neuId] = rest;
        durch.set(neuId, p.id);
      }
      const vorher = stand;
      if (drin) {
        try {
          const nachher = uebernimm(stand, personId, [{ vorschlag: v, ziel: p.ziel, verborgen: v.art === "nochJemand" && !!v.wer.vertraulich }], wer);
          stand = festeKennungen(vorher, nachher, neuId, kennung("f", s.brief, v.id));
        } catch {
          // Einzeln möglich, zusammen nicht: etwa zwei Mütter in zwei Briefen.
          merke({ ...p, unmoeglich: true });
          continue;
        }
        if (neuId in stand.personen) neue.set(neuId, s.brief);
        for (const [neu, alt] of [[stand.personen, vorher.personen], [stand.familien, vorher.familien]] as const) {
          for (const id of Object.keys(neu)) if (!(id in alt)) durch.set(id, p.id);
        }
      }
      if (v.art === "ehe") {
        const familieId = weg === "neu" ? Object.keys(stand.familien).find((id) => !(id in vorher.familien)) : p.ziel;
        eheZu.set(v.id, { punkt: p.id, neu: weg === "neu", ...(familieId && { familieId }) });
      }
      merke(p);
    }

    fotos.forEach((imBrief, i) => {
      const lokal = `foto${i}`;
      const id = kennung("m", s.brief, lokal);
      if (!offen(lokal) || id in stand.medien) return;
      const p: Punkt = { ...basis(lokal), art: "foto", titel: "Foto", text: "", foto: { id, imBrief }, braucht: anker ? [anker] : [] };
      if (nimm?.has(p.id)) stand = fuegeFotosHinzu(stand, [{ id, dateiname: `${p.bei} ${i + 1}.jpg`, personId }], wer);
      merke(p);
    });
    if (s.hinweis?.trim() && offen("hinweis")) merke({ ...basis("hinweis"), art: "nachricht", titel: "Nachricht", text: s.hinweis.trim(), braucht: [] });
  };

  let rest = [...sendungen].sort((a, b) => a.zeit.localeCompare(b.zeit));
  // Geht die Uhr eines Geräts nach, kommt ein Brief vor dem, auf dem er aufbaut.
  for (let vorher = Infinity; rest.length && rest.length < vorher; ) {
    vorher = rest.length;
    rest = rest.filter((s) => {
      // Die Kennung kommt von außen.
      if (!Object.hasOwn(stand.personen, (Object.hasOwn(zu, s.personId) && zu[s.personId]) || s.personId)) return true;
      spiele(s);
      return false;
    });
  }
  return { baum: stand, punkte, neue, gleich: zu, verwaist: rest };
}

/** Was eben entstanden ist, bekommt eine Kennung, die sich aus dem Brief ergibt und daher überall gleich lautet. */
function festeKennungen(vorher: Stammbaum, nachher: Stammbaum, personId: string, familieId: string): Stammbaum {
  const neu = <T>(jetzt: Record<string, T>, alt: Record<string, T>) => Object.keys(jetzt).filter((id) => !(id in alt));
  const namen = new Map([
    ...neu(nachher.personen, vorher.personen).map((id) => [id, personId] as const),
    ...neu(nachher.familien, vorher.familien).map((id) => [id, familieId] as const),
  ]);
  if (!namen.size) return nachher;
  const um = (id: string) => namen.get(id) ?? id;
  const person = (p: Person): Person => ({
    ...p,
    id: um(p.id),
    familienIds: p.familienIds.map(um),
    ...(p.elternFamilieId && { elternFamilieId: um(p.elternFamilieId) }),
  });
  const familie = (f: Familie): Familie => ({
    ...f,
    id: um(f.id),
    ...(f.partner1Id && { partner1Id: um(f.partner1Id) }),
    ...(f.partner2Id && { partner2Id: um(f.partner2Id) }),
    kinderIds: f.kinderIds.map(um),
  });
  const alle = <T extends { id: string }>(jetzt: Record<string, T>, alt: Record<string, T>, wandle: (d: T) => T) =>
    Object.fromEntries(Object.entries(jetzt).map(([id, d]) => [um(id), d === alt[id] ? d : wandle(d)]));
  return { ...nachher, personen: alle(nachher.personen, vorher.personen, person), familien: alle(nachher.familien, vorher.familien, familie) };
}

/** Ein Klick soll nur übernehmen, was nichts ersetzt und niemanden doppelt einträgt. */
export const vorgewaehlt = (p: Punkt) => !p.unmoeglich && !p.unklar && !p.aehnliche.length && p.art !== "geaendert" && p.art !== "nachricht";

/** Ohne die Person, an der sie hängt, geht eine Angabe nicht. */
export function moegliche(punkte: Punkt[], an: ReadonlySet<string>): Set<string> {
  const nach = new Map(punkte.map((p) => [p.id, p]));
  const geht = (id: string): boolean => {
    const p = nach.get(id);
    return !!p && !p.unmoeglich && an.has(id) && p.braucht.every(geht);
  };
  return new Set(punkte.filter((p) => geht(p.id)).map((p) => p.id));
}

const zahl = (n: number, eins: string, viele: string) => (n ? [`${n} ${n === 1 ? eins : viele}`] : []);

/** „6 Personen, 4 Fotos“ */
export function zusammengefasst(punkte: Punkt[], verwaist = 0): string {
  const n = (art: Punkt["art"]) => punkte.filter((p) => p.art === art).length;
  return [
    ...zahl(n("person"), "Person", "Personen"), ...zahl(n("foto"), "Foto", "Fotos"), ...zahl(n("neu"), "Angabe", "Angaben"),
    ...zahl(n("geaendert"), "Änderung", "Änderungen"), ...zahl(n("nachricht"), "Nachricht", "Nachrichten"), ...zahl(verwaist, "Eintrag ohne Platz", "Einträge ohne Platz"),
  ].join(", ");
}

/** Eigene Briefe, die an diesen anschließen; sie hängen ohne ihn in der Luft. */
export function anschliessende(beitraege: Beitrag[], brief: string): Beitrag[] {
  const weg = new Set([brief]);
  for (const b of weg) for (const x of beitraege) if (x.personId.startsWith(`p_${b}_`) || x.angaben.nochJemand.some((n) => n.familieId?.startsWith(`f_${b}_`))) weg.add(x.brief);
  weg.delete(brief);
  return beitraege.filter((b) => weg.has(b.brief));
}

/** Nur die neuen Personen und wer unmittelbar zu ihnen gehört, für ein kleines Bild. */
export function umgebung(baum: Stammbaum, neue: ReadonlySet<string>): Stammbaum {
  const da = new Set(neue);
  for (const f of Object.values(baum.familien)) {
    const alle = [...partnerIds(f), ...f.kinderIds];
    if (alle.some((id) => neue.has(id))) alle.forEach((id) => da.add(id));
  }
  const medien = { ...baum.medien };
  return { ...baum, medien, ...gleicheAn(Object.fromEntries(Object.entries(baum.personen).filter(([id]) => da.has(id))), { ...baum.familien }, medien) };
}
