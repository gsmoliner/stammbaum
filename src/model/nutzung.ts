import { matchPath } from "react-router";
import type { Herkunft } from "@/model/aufzeichnung";
import { KNOEPFE } from "@/model/knoepfe";

/**
 * Nutzungsprotokoll: was jemand in der App tut, damit sich zeigt, wo sie umständlich ist. Alles hier kommt aus festen
 * Listen im Code, nie aus dem Stammbaum: keine Namen, Suchwörter, Texte und keine Kennungen aus der Adresse.
 */
export type Art =
  | "seite"
  | "knopf"
  /** Mehrmals auf etwas getippt, das nichts tut. */
  | "leer"
  | "anfang"
  | "fertig"
  | "abbruch"
  | "fehler"
  /** Fenster in den Hintergrund gelegt und wieder geholt. */
  | "weg"
  | "da";

export interface Ereignis {
  /** Zeitpunkt in Millisekunden. */
  z: number;
  a: Art;
  /** Seite, Knopf, Ablauf oder Fehlerart. */
  w: string;
  /** Bei „seite“: über „Zurück“ gekommen. */
  r?: 1;
}

export interface Geraet {
  art: "Computer" | "Handy" | "Tablet";
  breite: number;
  hoehe: number;
  groesse: string;
  farben: string;
  /** Als eigene App installiert, nicht im Browser. */
  app: boolean;
  version: string;
}

export interface Tagesprotokoll {
  v: 1;
  geraet: Geraet;
  ereignisse: Ereignis[];
}

export interface Vorschlag {
  v: 1;
  text: string;
  zeit: string;
  seite: string;
  geraet: Geraet;
}

const SEITEN: [muster: string, name: string][] = [
  ["/", "Startseite"],
  ["/anfang/:schritt?", "Geführter Anfang"],
  ["/person/:id", "Personenkarte"],
  ["/person/:id/bearbeiten", "Person bearbeiten"],
  ["/baum/alle", "Ganzer Stammbaum"],
  ["/baum/:id?", "Stammbaum"],
  ["/poster", "Poster"],
  ["/personen", "Alle Personen"],
  ["/verwandt/:a?/:b?", "Wie verwandt?"],
  ["/aelteste/:id?", "Älteste Vorfahren"],
  ["/faecher/:id?", "Schaubilder"],
  ["/zeitleiste/:id?", "Zeitleiste"],
  ["/karte", "Karte der Orte"],
  ["/buch/:id?", "Familienbuch"],
  ["/geburtstage", "Geburtstagskalender"],
  ["/fotowand", "Fotowand"],
  ["/zahlen", "Familie in Zahlen"],
  ["/diashow/:id?", "Diashow"],
  ["/film/:id?", "Familienfilm"],
  ["/kette/:id?/:ziel?", "Händedruck-Kette"],
  ["/anzeige", "Anzeige"],
  ["/mehr", "Mehr"],
  ["/luecken", "Lücken und Fehler"],
  ["/teilen/:id?", "Familien-Link"],
  ["/teilen/mitbau/:id", "Mitbau-Link"],
  ["/mitbau/:id", "Neues vom Mitbauen"],
  ["/bearbeiter", "Gemeinsam bearbeiten"],
  ["/bitten/:id", "Um Ergänzung bitten"],
  ["/ergaenzungen", "Ergänzungen"],
  ["/ergaenzungen/:geheim", "Antwort prüfen"],
  ["/funde", "Funde aus der Recherche"],
  ["/funde/:gruppe", "Funde zu einer Person"],
  ["/vorlesen/:id", "Eintrag vorlesen lassen"],
  ["/verlauf", "Änderungsverlauf"],
  ["/vulgonamen", "Vulgonamen"],
  ["/hoefe", "Höfe"],
  ["/hof/:name", "Hof"],
  ["/orte", "Orte"],
  ["/orte/:schluessel", "Ort zuordnen"],
  ["/einstellungen", "Einstellungen"],
  ["/daten", "Einstellungen"],
  ["/fotos", "Fotos hinzufügen"],
  ["/pruefliste", "Prüfliste"],
  ["/einlesen", "Einlesen"],
  ["/zurueckspielen", "Sicherung zurückspielen"],
  ["/auswertung", "Auswertung"],
];

/** Name der Seite ohne alles, was in der Adresse steht. */
export const seitenname = (pfad: string) => SEITEN.find(([muster]) => matchPath(muster, pfad))?.[1] ?? "Andere Seite";

const MIT_NAMEN = [
  "Großvater", "Großmutter",
  "2× im Bild,", "Vater hinzufügen", "Mutter hinzufügen", "Kind hinzufügen", "Partner/in hinzufügen",
  "Eltern anzeigen", "Alle Kinder anzeigen", "Partner anzeigen", "Zweig zeigen", "Weitere Vorfahren", "Mögliche Vorfahren", "Möglicher Vater", "Mögliche Mutter", "Alter heute", "Schaubild wählen",
];

/** Beschriftung, wenn sie wörtlich im Code steht. */
export function bekannt(text: string): string | undefined {
  const rein = text.replace(/\s+/g, " ").replace(/\s*\(\d+[^)]*\)$/, "").replace(/^Alle \d+ /, "Alle ").trim();
  return KNOEPFE.has(rein) ? rein : MIT_NAMEN.find((h) => rein.startsWith(`${h} `) || rein.startsWith(`${h}: `));
}

// --- Auswertung ---

export interface Tag extends Herkunft {
  datum: string;
  inhalt: Tagesprotokoll;
}

export interface Zaehlung {
  name: string;
  anzahl: number;
}

export interface Auswertung {
  tage: number;
  /** Tätige Zeit; Pausen über zwei Minuten zählen nicht. */
  minuten: number;
  seiten: (Zaehlung & { minuten: number })[];
  knoepfe: Zaehlung[];
  /** Seiten, die nach wenigen Sekunden über „Zurück“ verlassen wurden. */
  gleichZurueck: Zaehlung[];
  leer: Zaehlung[];
  fehler: Zaehlung[];
  ablaeufe: { name: string; fertig: number; abgebrochen: number; sekunden?: number }[];
  /** Häufige Wege von einer Seite zur nächsten. */
  wege: Zaehlung[];
}

const PAUSE = 2 * 60_000;
const GLEICH = 6000;

class Zaehler {
  private stand = new Map<string, number>();
  zaehle(name: string, um = 1) {
    this.stand.set(name, (this.stand.get(name) ?? 0) + um);
  }
  hole = (name: string) => this.stand.get(name) ?? 0;
  liste = (): Zaehlung[] => [...this.stand].map(([name, anzahl]) => ({ name, anzahl })).sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, "de"));
}

export function werteAus(tage: Tag[]): Auswertung {
  const [seiten, knoepfe, gleichZurueck, leer, fehler, zeit, wege, fertig, abbruch] = Array.from({ length: 9 }, () => new Zaehler()) as [Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler];
  const dauern = new Map<string, number[]>();
  let gesamt = 0;
  for (const { inhalt } of tage) {
    let seite: Ereignis | undefined;
    let vorher: Ereignis | undefined;
    const offen = new Map<string, number>();
    for (const e of [...inhalt.ereignisse].sort((a, b) => a.z - b.z)) {
      // Im Hintergrund vergeht Zeit, in der niemand etwas tut.
      const vergangen = vorher && vorher.a !== "weg" ? e.z - vorher.z : 0;
      if (vergangen <= PAUSE) {
        gesamt += vergangen;
        if (seite) zeit.zaehle(seite.w, vergangen);
      }
      const wo = seite?.w ?? "Andere Seite";
      switch (e.a) {
        case "seite":
          seiten.zaehle(e.w);
          if (seite && e.r && e.z - seite.z < GLEICH) gleichZurueck.zaehle(seite.w);
          if (seite && !e.r && seite.w !== e.w) wege.zaehle(`${seite.w} → ${e.w}`);
          seite = e;
          break;
        case "knopf":
          knoepfe.zaehle(`${e.w} (${wo})`);
          break;
        case "leer":
          leer.zaehle(`${e.w} (${wo})`);
          break;
        case "fehler":
          fehler.zaehle(`${e.w} (${wo})`);
          break;
        case "anfang":
          offen.set(e.w, e.z);
          break;
        case "fertig":
        case "abbruch": {
          (e.a === "fertig" ? fertig : abbruch).zaehle(e.w);
          const seit = offen.get(e.w);
          if (e.a === "fertig" && seit !== undefined) dauern.set(e.w, [...(dauern.get(e.w) ?? []), e.z - seit]);
          offen.delete(e.w);
        }
      }
      vorher = e;
    }
  }
  const minuten = (ms: number) => Math.round(ms / 60_000);
  const namen = [...new Set([...fertig.liste(), ...abbruch.liste()].map((z) => z.name))];
  return {
    tage: new Set(tage.map((t) => t.datum)).size,
    minuten: minuten(gesamt),
    seiten: seiten.liste().map((s) => ({ ...s, minuten: minuten(zeit.hole(s.name)) })),
    knoepfe: knoepfe.liste(),
    gleichZurueck: gleichZurueck.liste(),
    leer: leer.liste(),
    fehler: fehler.liste(),
    ablaeufe: namen
      .map((name) => {
        const d = (dauern.get(name) ?? []).sort((a, b) => a - b);
        return { name, fertig: fertig.hole(name), abgebrochen: abbruch.hole(name), ...(d.length && { sekunden: Math.round(d[Math.floor(d.length / 2)]! / 1000) }) };
      })
      .sort((a, b) => b.abgebrochen - a.abgebrochen || b.fertig - a.fertig),
    wege: wege.liste(),
  };
}

const uhr = (z: number) => new Date(z).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const SATZ: Record<Art, (w: string) => string> = {
  seite: (w) => `Seite: ${w}`,
  knopf: (w) => `tippt auf: ${w}`,
  leer: (w) => `tippt vergeblich auf: ${w}`,
  anfang: (w) => `beginnt: ${w}`,
  fertig: (w) => `fertig: ${w}`,
  abbruch: (w) => `abgebrochen: ${w}`,
  fehler: (w) => `Fehler: ${w}`,
  weg: () => "verlässt die App",
  da: () => "kommt zurück",
};

/** Ein Tag Schritt für Schritt. */
export const schritte = (tag: Tagesprotokoll) =>
  tag.ereignisse.map((e) => `${uhr(e.z)} ${SATZ[e.a]?.(e.w) ?? ""}${e.a === "seite" && e.r ? " (über „Zurück“)" : ""}`);

const beschreibeGeraet = (g: Geraet) =>
  `${g.art}${g.app ? ", als App" : ""}, ${g.breite} × ${g.hoehe}, Größe „${g.groesse}“, Farben „${g.farben}“, Version ${g.version}`;
export { beschreibeGeraet };

export interface Geraetestand {
  geraet: string;
  angaben: Geraet;
  /** Zeitpunkt der letzten Aufzeichnung in Millisekunden. */
  zuletzt: number;
  aktuell: boolean;
}

const vergleiche = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

/** Welche Version zuletzt auf jedem Gerät lief, das zuletzt benutzte zuerst. `hier` ist die Version dieser App. */
export function geraetestand(tage: Tag[], hier: string): Geraetestand[] {
  const stand = new Map<string, Omit<Geraetestand, "aktuell">>();
  for (const { geraet, inhalt } of tage) {
    const zuletzt = Math.max(0, ...inhalt.ereignisse.map((e) => e.z));
    if (zuletzt >= (stand.get(geraet)?.zuletzt ?? 0)) stand.set(geraet, { geraet, angaben: inhalt.geraet, zuletzt });
  }
  const alle = [...stand.values()].sort((a, b) => b.zuletzt - a.zuletzt);
  // Auch dieses Gerät kann hinterherhinken; dann zählt die neueste Version, die irgendwo lief.
  const neueste = alle.reduce((n, { angaben }) => (vergleiche(angaben.version, n) > 0 ? angaben.version : n), hier);
  return alle.map((g) => ({ ...g, aktuell: g.angaben.version === neueste }));
}

/** Kennungen aller Stammbäume, in fester Reihenfolge: der am längsten bekannte zuerst. */
export function stammbaeume(tage: Tag[], vorschlaege: { stammbaum?: string; inhalt: Vorschlag }[]): string[] {
  const seit = new Map<string, string>();
  for (const { stammbaum, datum } of [...tage, ...vorschlaege.map((v) => ({ stammbaum: v.stammbaum, datum: v.inhalt.zeit.slice(0, 10) }))]) {
    if (stammbaum && datum < (seit.get(stammbaum) ?? "9")) seit.set(stammbaum, datum);
  }
  return [...seit].sort(([a, x], [b, y]) => x.localeCompare(y) || a.localeCompare(b)).map(([kennung]) => kennung);
}

/** Alles zum Weitergeben an jemanden, der die App verbessert. `nenne` gibt einem Stammbaum seinen Namen. */
export function alsText(tage: Tag[], vorschlaege: { stammbaum?: string; inhalt: Vorschlag }[], nenne: (stammbaum?: string) => string): string {
  const a = werteAus(tage);
  const liste = (titel: string, zeilen: string[]) => (zeilen.length ? ["", titel, ...zeilen.map((z) => `- ${z}`)] : []);
  const zaehlung = (z: Zaehlung) => `${z.anzahl}× ${z.name}`;
  return [
    `Nutzung der App: ${a.tage} ${a.tage === 1 ? "Tag" : "Tage"}, ${a.minuten} Minuten`,
    ...liste("Verbesserungsvorschläge", vorschlaege.map(({ stammbaum, inhalt: v }) => `${v.zeit.slice(0, 10)}, ${nenne(stammbaum)}, Seite „${v.seite}“, ${v.geraet.art}: ${v.text}`)),
    ...liste("Abläufe", a.ablaeufe.map((x) => `${x.name}: ${x.fertig}× fertig, ${x.abgebrochen}× abgebrochen${x.sekunden === undefined ? "" : `, meist ${x.sekunden} Sekunden`}`)),
    ...liste("Vergeblich getippt", a.leer.map(zaehlung)),
    ...liste("Gleich wieder zurück", a.gleichZurueck.map(zaehlung)),
    ...liste("Fehler", a.fehler.map(zaehlung)),
    ...liste("Seiten", a.seiten.map((s) => `${zaehlung(s)}, ${s.minuten} Minuten`)),
    ...liste("Knöpfe", a.knoepfe.map(zaehlung)),
    ...liste("Wege", a.wege.map(zaehlung)),
    ...tage.flatMap((t) => liste(`${t.datum}, ${nenne(t.stammbaum)}, ${beschreibeGeraet(t.inhalt.geraet)}`, schritte(t.inhalt))),
  ].join("\n");
}
