import { matchPath } from "react-router";
import type { Herkunft } from "@/model/aufzeichnung";
import { SCHRITTE } from "@/model/anfang";
import { BESCHRIFTUNGEN, HINTEN, VORNE } from "@/model/beschriftungen";
import { KNOEPFE } from "@/model/knoepfe";

/**
 * Nutzungsprotokoll: was jemand in der App tut, damit sich zeigt, wo sie umständlich ist. Alles hier kommt aus festen
 * Listen im Code, nie aus dem Stammbaum: keine Namen, Suchwörter, Texte und keine Kennungen aus der Adresse.
 */
export type Art =
  | "start"
  | "seite"
  | "knopf"
  /** Auf etwas getippt, das nichts tut. */
  | "tipp"
  /** Mehrmals auf etwas getippt, das nichts tut. */
  | "leer"
  /** Rechte Maustaste. */
  | "rechts"
  | "feld"
  | "taste"
  | "fenster"
  | "anfang"
  | "fertig"
  | "abbruch"
  | "fehler"
  /** Länger nichts getan. */
  | "pause"
  | "rollen"
  /** Die App hat eine Weile nicht reagiert. */
  | "haengt"
  | "groesse"
  | "maus"
  | "sicht"
  /** Fenster in den Hintergrund gelegt und wieder geholt. */
  | "weg"
  | "da";

export interface Ereignis {
  /** Zeitpunkt in Millisekunden. */
  z: number;
  a: Art;
  /** Seite, Knopf, Feld, Ablauf oder Fehlerart. */
  w: string;
  /** Bei „seite“: über „Zurück“ gekommen. */
  r?: 1;
  /** Wo in der Seite, etwa „Fenster Partner/in hinzufügen“. */
  o?: string;
  /** Stelle im Fenster, bei „start“ und „groesse“ dessen Maße, bei „rollen“ y in Prozent. */
  x?: number;
  y?: number;
  /** Dauer in Millisekunden. */
  d?: number;
  /** Klicks kurz hintereinander, Eingaben im Feld, laufende Nummer der Seite oder Vergrößerung in Prozent. */
  n?: number;
  /** Im Feld: davon gelöscht. Beim Rollen: Richtungswechsel. */
  k?: number;
  /** Zustand danach: auf, zu, an, aus, leer, ausgefüllt, geändert, unverändert. */
  s?: string;
  /** Bei „sicht“: Knöpfe und Felder im Bild und darunter. */
  l?: string[];
  u?: string[];
}

/** Zusätzlich zu Art und Name. */
export type Angaben = Omit<Ereignis, "z" | "a" | "w">;

/** Nur für die Analyse: zu viel und zu klein, um es zu lesen, und als Erstes entbehrlich, wenn der Platz knapp wird. */
export const FEIN: ReadonlySet<Art> = new Set(["maus", "sicht", "tipp"]);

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

const ANFANG = "Geführter Anfang";

const SEITEN: [muster: string, name: string][] = [
  ["/", "Startseite"],
  ["/anfang/:schritt?", ANFANG],
  ["/person/:id", "Personenseite"],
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
  ["/zusammen", "Teilen und mitarbeiten"],
  ["/teilen/:id?", "Familien-Link"],
  ["/teilen/mitbau/:id", "Mitbau-Link"],
  ["/mitbau/:id", "Neues vom Mitbauen"],
  ["/bearbeiter", "Gemeinsam bearbeiten"],
  ["/bitten/:id", "Um Ergänzung bitten"],
  ["/ergaenzungen", "Ergänzungen"],
  ["/ergaenzungen/:geheim", "Antwort prüfen"],
  ["/funde", "Funde aus der Recherche"],
  ["/funde/:gruppe", "Funde zu einer Person"],
  ["/vorlesen/:id", "Handschrift entziffern lassen"],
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
export function seitenname(pfad: string): string {
  const name = SEITEN.find(([muster]) => matchPath(muster, pfad))?.[1] ?? "Andere Seite";
  if (name !== ANFANG) return name;
  const schritt = matchPath("/anfang/:schritt", pfad)?.params.schritt;
  return `${ANFANG}: ${(SCHRITTE.find((s) => s.id === schritt) ?? SCHRITTE[0]!).name}`;
}

/** Beschriftung, wenn sie wörtlich im Code steht; von „Anna Muster entfernen“ bleibt „… entfernen“. */
export function bekannt(text: string): string | undefined {
  const rein = text.replace(/\s+/g, " ").replace(/\s*\(\d+[^)]*\)$/, "").replace(/^Alle \d+ /, "Alle ").replace(/^\d+ /, "").replace(/ ?, schon eingetragen$/, "").trim();
  if (!rein) return undefined;
  if (KNOEPFE.has(rein) || BESCHRIFTUNGEN.has(rein)) return rein;
  const vorne = VORNE.filter((h) => rein.startsWith(`${h} `) || rein.startsWith(`${h}: `)).sort((a, b) => b.length - a.length)[0];
  if (vorne) return vorne;
  const hinten = HINTEN.find((h) => rein.endsWith(` ${h}`));
  return hinten && `… ${hinten}`;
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
  /** Lange nichts getan, obwohl die App offen war; dazu, worauf die Maus zeigte. */
  gezoegert: (Zaehlung & { sekunden: number })[];
  /** Doppelt oder noch öfter kurz hintereinander geklickt. */
  mehrfach: Zaehlung[];
  /** Felder, die leer verlassen wurden. */
  leereFelder: Zaehlung[];
  /** Seiten, auf denen suchend hinauf und hinunter gerollt wurde. */
  gesucht: Zaehlung[];
  haengt: Zaehlung[];
  /** Geführter Anfang Schritt für Schritt. */
  schritteAnfang: { name: string; anzahl: number; sekunden: number; aufgehoert: number }[];
}

const PAUSE = 2 * 60_000;
const GLEICH = 6000;
/** Kürzer überlegt man eben, länger hat man die App nur offen gelassen. */
const ZOEGERN = [10_000, PAUSE] as const;
/** So viele Richtungswechsel beim Rollen in dieser Zeit gelten als Suchen. */
const [WECHSEL, SUCHZEIT] = [3, 20_000];

/** Hier klickt man absichtlich schnell. */
const ABSICHT: ReadonlySet<string> = new Set(["Vergrößern", "Verkleinern", "Vorige Person", "Nächste Person", "Voriger Monat", "Nächster Monat", "Voriges Jahr", "Nächstes Jahr"]);

class Zaehler {
  private stand = new Map<string, number>();
  zaehle(name: string, um = 1) {
    this.stand.set(name, (this.stand.get(name) ?? 0) + um);
  }
  hole = (name: string) => this.stand.get(name) ?? 0;
  liste = (): Zaehlung[] => [...this.stand].map(([name, anzahl]) => ({ name, anzahl })).sort((a, b) => b.anzahl - a.anzahl || a.name.localeCompare(b.name, "de"));
}

/** Ältere Aufzeichnungen nennen die Seite noch anders; sonst stünde sie in der Auswertung zweimal da. */
const UMBENANNT: Record<string, string> = { Personenkarte: "Personenseite", "Eintrag vorlesen lassen": "Handschrift entziffern lassen" };
const heutigerName = (e: Ereignis): Ereignis => (e.a === "seite" && UMBENANNT[e.w] ? { ...e, w: UMBENANNT[e.w]! } : e);

export function werteAus(tage: Tag[]): Auswertung {
  const [seiten, knoepfe, gleichZurueck, leer, fehler, zeit, wege, fertig, abbruch] = Array.from({ length: 9 }, () => new Zaehler()) as [Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler];
  const [gezoegert, zoegerzeit, mehrfach, leereFelder, gesucht, haengt, aufgehoert] = Array.from({ length: 7 }, () => new Zaehler()) as [Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler, Zaehler];
  const dauern = new Map<string, number[]>();
  let gesamt = 0;
  for (const { inhalt } of tage) {
    let seite: Ereignis | undefined;
    let vorher: Ereignis | undefined;
    const offen = new Map<string, number>();
    let klick: Ereignis | undefined;
    // Beim Verlassen kann die nächste Seite schon vor dem Abbruch stehen.
    let imAnfang: string | undefined;
    let wechsel: { z: number; k: number }[] = [];
    for (const e of inhalt.ereignisse.map(heutigerName).sort((a, b) => a.z - b.z)) {
      // Im Hintergrund vergeht Zeit, in der niemand etwas tut.
      const vergangen = vorher && vorher.a !== "weg" ? e.z - vorher.z : 0;
      if (vergangen <= PAUSE) {
        gesamt += vergangen;
        if (seite) zeit.zaehle(seite.w, vergangen);
      }
      const wo = seite?.w ?? "Andere Seite";
      if (seite?.w.startsWith(ANFANG)) imAnfang = seite.w;
      switch (e.a) {
        case "seite":
          seiten.zaehle(e.w);
          if (seite && e.r && e.z - seite.z < GLEICH) gleichZurueck.zaehle(seite.w);
          if (seite && !e.r && seite.w !== e.w) wege.zaehle(`${seite.w} → ${e.w}`);
          seite = e;
          wechsel = [];
          break;
        case "knopf": {
          const name = `${e.w} (${e.o ? `${wo}, ${e.o}` : wo})`;
          // Der zweite Klick eines Doppelklicks ist keine zweite Benutzung.
          if (!e.n || e.n < 2) knoepfe.zaehle(name);
          // Je Folge einmal, nicht je Klick.
          else if (ABSICHT.has(e.w)) knoepfe.zaehle(name);
          else if (e.n === 2 || klick?.w !== e.w) mehrfach.zaehle(name);
          klick = e;
          break;
        }
        case "pause":
          if (e.d !== undefined && e.d >= ZOEGERN[0] && e.d <= ZOEGERN[1]) {
            const name = `${e.w} (${wo})`;
            gezoegert.zaehle(name);
            zoegerzeit.zaehle(name, e.d);
          }
          break;
        case "feld":
          // Wer nur mit der Tabulatortaste durchgeht, hat nicht überlegt.
          if (e.s === "leer" && (e.d ?? 0) >= 1000) leereFelder.zaehle(`${e.w} (${wo})`);
          break;
        case "rollen":
          wechsel = [...wechsel.filter((r) => e.z - r.z < SUCHZEIT), { z: e.z, k: e.k ?? 0 }];
          if (wechsel.reduce((summe, r) => summe + r.k, 0) >= WECHSEL) {
            gesucht.zaehle(wo);
            wechsel = [];
          }
          break;
        case "haengt":
          haengt.zaehle(wo);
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
          if (e.a === "abbruch" && e.w === ANFANG) aufgehoert.zaehle(imAnfang ?? wo);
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
    gezoegert: gezoegert.liste().map((g) => ({ ...g, sekunden: Math.round(zoegerzeit.hole(g.name) / g.anzahl / 1000) })),
    mehrfach: mehrfach.liste(),
    leereFelder: leereFelder.liste(),
    gesucht: gesucht.liste(),
    haengt: haengt.liste(),
    schritteAnfang: SCHRITTE.map(({ name }) => ({ name, voll: `${ANFANG}: ${name}` }))
      .filter(({ voll }) => seiten.hole(voll))
      .map(({ name, voll }) => ({ name, anzahl: seiten.hole(voll), sekunden: Math.round(zeit.hole(voll) / 1000), aufgehoert: aufgehoert.hole(voll) })),
  };
}

const uhr = (z: number) => new Date(z).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const sek = (e: Ereignis) => `${Math.round((e.d ?? 0) / 1000)} Sekunden`;

const SATZ: Record<Exclude<Art, "maus" | "sicht" | "tipp">, (e: Ereignis) => string> = {
  start: () => "öffnet die App",
  seite: (e) => `Seite: ${e.w}${e.r ? " (über „Zurück“)" : ""}`,
  knopf: (e) => `tippt auf: ${e.w}${e.s ? `, ${e.s}` : ""}${e.n && e.n > 1 ? ` (${e.n}. Klick)` : ""}${e.o ? ` · ${e.o}` : ""}`,
  leer: (e) => `tippt vergeblich auf: ${e.w}`,
  rechts: (e) => `rechte Maustaste auf: ${e.w}`,
  feld: (e) => `Feld: ${e.w}, ${e.s ?? ""}, ${sek(e)}`,
  taste: (e) => `Taste: ${e.w}`,
  fenster: (e) => `Fenster ${e.s ?? ""}: ${e.w}`,
  anfang: (e) => `beginnt: ${e.w}`,
  fertig: (e) => `fertig: ${e.w}`,
  abbruch: (e) => `abgebrochen: ${e.w}`,
  fehler: (e) => `Fehler: ${e.w}`,
  pause: (e) => `tut ${sek(e)} nichts: ${e.w}`,
  rollen: (e) => `rollt bis ${e.y ?? 0} %`,
  haengt: (e) => `App hängt ${sek(e)}`,
  groesse: (e) => `Fenstergröße ${e.x} × ${e.y}`,
  weg: () => "verlässt die App",
  da: () => "kommt zurück",
};

/** Ein Tag Schritt für Schritt, ohne die Einzelheiten für die Analyse. */
export const schritte = (tag: Tagesprotokoll) =>
  tag.ereignisse.flatMap((e) => (e.a in SATZ ? [`${uhr(e.z)} ${SATZ[e.a as keyof typeof SATZ](e)}`] : []));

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
    ...liste("Gezögert", a.gezoegert.map((g) => `${zaehlung(g)}, je ${g.sekunden} Sekunden`)),
    ...liste("Doppelt oder öfter geklickt", a.mehrfach.map(zaehlung)),
    ...liste("Felder leer gelassen", a.leereFelder.map(zaehlung)),
    ...liste("Suchend gerollt", a.gesucht.map(zaehlung)),
    ...liste("App hat gehangen", a.haengt.map(zaehlung)),
    ...liste(ANFANG, a.schritteAnfang.map((s) => `${s.name}: ${s.anzahl}× geöffnet, ${s.sekunden} Sekunden, ${s.aufgehoert}× hier aufgehört`)),
    ...liste("Seiten", a.seiten.map((s) => `${zaehlung(s)}, ${s.minuten} Minuten`)),
    ...liste("Knöpfe", a.knoepfe.map(zaehlung)),
    ...liste("Wege", a.wege.map(zaehlung)),
    ...tage.flatMap((t) => liste(`${t.datum}, ${nenne(t.stammbaum)}, ${beschreibeGeraet(t.inhalt.geraet)}`, schritte(t.inhalt))),
  ].join("\n");
}

/** So steht es auch in der Datei, damit sie ohne den Code zu verstehen ist. */
const LESEHILFE = {
  zweck: "Bedienung der Stammbaum-App zum Auswerten. Enthält keine Namen von Personen und nichts Eingetipptes.",
  zeile: "[Millisekunden seit „beginn“ des Tages, Art, Nummer in „texte“, weitere Angaben]",
  arten: {
    start: "App geöffnet; x, y Fenstergröße, n Vergrößerung in %",
    seite: "Seite geöffnet; r=1 über „Zurück“, n laufende Nummer der Adresse seit dem Öffnen (gleiche Nummer = wieder dieselbe Person oder Seite)",
    knopf: "geklickt; x, y Stelle, n ab 2 = weiterer Klick kurz hintereinander (die App kann ihn abgefangen haben), s Zustand danach",
    tipp: "auf etwas geklickt, das nichts tut", leer: "dasselbe zum zweiten Mal an derselben Stelle", rechts: "rechte Maustaste",
    feld: "Feld verlassen; d Dauer, n Eingaben, k davon Löschungen, s Ergebnis", taste: "Sondertaste oder Tastenkürzel, nie Buchstaben",
    fenster: "Fenster auf oder zu", anfang: "Ablauf begonnen", fertig: "Ablauf fertig", abbruch: "Ablauf verlassen", fehler: "Meldung oder Störung",
    pause: "d Millisekunden nichts getan, endet zu diesem Zeitpunkt; worauf die Maus zeigte oder welches Feld offen war",
    rollen: "gerollt; x von, y bis in %, k Richtungswechsel", haengt: "App hat d Millisekunden nicht reagiert", groesse: "neue Fenstergröße, n Vergrößerung in %",
    maus: "Stelle der Maus, höchstens zweimal je Sekunde, nur bei Bewegung", sicht: "l im Bild, u darunter (×n = mehrere gleiche)",
    weg: "App verlassen", da: "zurückgekommen",
  },
  angaben: "o ist der Bereich der Seite. o, l und u sind Nummern in „texte“. Fehlt etwas, war es nicht bekannt. Ältere Fassungen der App zeichneten nur Seiten, Knöpfe, Abläufe und Fehler auf.",
};

/** Für die Analyse: alles, platzsparend, mit Lesehilfe. */
export function alsAnalyse(tage: Tag[], vorschlaege: { stammbaum?: string; inhalt: Vorschlag }[], nenne: (stammbaum?: string) => string) {
  const texte = new Map<string, number>();
  const nummer = (text: string) => {
    if (!texte.has(text)) texte.set(text, texte.size);
    return texte.get(text)!;
  };
  const geraete = [...new Set(tage.map((t) => t.geraet))];
  const inhalt = [...tage]
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((t) => {
      const ereignisse = [...t.inhalt.ereignisse].sort((a, b) => a.z - b.z);
      const beginn = ereignisse[0]?.z ?? 0;
      return {
        stammbaum: nenne(t.stammbaum),
        geraet: geraete.indexOf(t.geraet) + 1,
        datum: t.datum,
        angaben: t.inhalt.geraet,
        beginn: new Date(beginn).toISOString(),
        ereignisse: ereignisse.map(({ z, a, w, o, l, u, ...rest }) => {
          const mehr = { ...rest, ...(o && { o: nummer(o) }), ...(l && { l: l.map(nummer) }), ...(u && { u: u.map(nummer) }) };
          return [z - beginn, a, nummer(w), ...(Object.keys(mehr).length ? [mehr] : [])];
        }),
      };
    });
  return {
    lesehilfe: LESEHILFE,
    uebersicht: werteAus(tage),
    vorschlaege: vorschlaege.map((v) => ({ stammbaum: nenne(v.stammbaum), ...v.inhalt })),
    texte: [...texte.keys()],
    tage: inhalt,
  };
}
