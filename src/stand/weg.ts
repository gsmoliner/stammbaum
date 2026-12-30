import { createContext, useContext, useState } from "react";
import { matchPath, useLocation } from "react-router";
import { kurzName } from "@/model/abfragen";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";

/** Eine besuchte Seite. `schluessel` ist die Kennung, die auch der Browser-Verlauf dafür führt. */
interface Halt {
  schluessel: string;
  pfad: string;
}

/** Eigenes Abbild des Browser-Verlaufs, denn der Browser verrät nicht, wohin „Zurück“ führt. */
export interface Weg {
  halte: Halt[];
  stelle: number;
  /** Zuletzt besuchte Personen in der Reihenfolge des ersten Besuchs. */
  spur: string[];
}

const SPUR_LAENGE = 5;
const HOECHSTENS = 100;

export const personAus = (pfad: string): string | undefined => {
  const id = matchPath("/person/:id/*", pfad)?.params.id ?? matchPath("/baum/:id", pfad)?.params.id;
  return id === "alle" ? undefined : id;
};

export const imBaum = (pfad: string) => /^\/baum(\/|$)/.test(pfad);

export function geheWeiter(weg: Weg, halt: Halt, art: "PUSH" | "REPLACE" | "POP"): Weg {
  let { halte, stelle } = weg;
  const bekannt = halte.findIndex((h) => h.schluessel === halt.schluessel && h.pfad === halt.pfad);
  if (art === "POP" && bekannt >= 0) stelle = bekannt;
  else if (art === "REPLACE" && stelle >= 0) halte = halte.map((h, i) => (i === stelle ? halt : h));
  else {
    // Auch von Hand eingegebene Adressen meldet der Browser als „POP“; sie beginnen eine neue Seite.
    halte = [...halte.slice(0, stelle + 1), halt].slice(-HOECHSTENS);
    stelle = halte.length - 1;
  }
  const person = personAus(halt.pfad);
  // Wer schon in der Spur steht, behält seinen Platz; sonst wanderten die Namen bei jedem Klick.
  const spur = person && !weg.spur.includes(person) ? [...weg.spur, person].slice(-SPUR_LAENGE) : weg.spur;
  return { halte, stelle, spur };
}

/**
 * Weg durch die Familienansicht am Handy, von der ersten Person bis zur jetzigen. Wer wieder zu jemandem auf dem Weg geht,
 * kürzt ihn dort ab. Große Bäume dazwischen zählen nicht, jede andere Seite beginnt einen neuen Weg.
 */
export function wanderweg(baum: Stammbaum, { halte, stelle }: Weg): string[] {
  let weg: string[] = [];
  for (const { pfad } of halte.slice(0, stelle + 1)) {
    if (!imBaum(pfad)) weg = [];
    if (!imBaum(pfad) || pfad.includes("?") || pfad === "/baum/alle") continue;
    const id = pfad === "/baum" ? startpersonId(baum) : personAus(pfad);
    if (!id || !(id in baum.personen)) continue;
    const schon = weg.indexOf(id);
    weg = schon < 0 ? [...weg, id] : weg.slice(0, schon + 1);
  }
  return weg;
}

const SEITEN: Record<string, string> = {
  "/": "Zurück zur Startseite",
  "/baum/alle": "Zurück zum ganzen Stammbaum",
  "/personen": "Zurück zu „Alle Personen“",
  "/mehr": "Zurück zu „Mehr“",
  "/einstellungen": "Zurück zu den Einstellungen",
  "/anzeige": "Zurück zu „Anzeige“",
  "/pruefliste": "Zurück zur Prüfliste",
  "/luecken": "Zurück zu „Lücken und Fehler“",
  "/aelteste": "Zurück zu den ältesten Vorfahren",
  "/zusammen": "Zurück zu „Teilen und mitarbeiten“",
  "/teilen": "Zurück zum Familien-Link",
  "/buch": "Zurück zum Familienbuch",
  "/geburtstage": "Zurück zum Geburtstagskalender",
  "/fotowand": "Zurück zur Fotowand",
  "/zahlen": "Zurück zu „Familie in Zahlen“",
  "/karte": "Zurück zur Karte",
  "/verlauf": "Zurück zum Änderungsverlauf",
  "/hoefe": "Zurück zu den Höfen",
  "/vulgonamen": "Zurück zu den Vulgonamen",
  "/orte": "Zurück zu „Orte zuordnen“",
  "/faecher": "Zurück zu den Schaubildern",
  "/zeitleiste": "Zurück zur Zeitleiste",
};

function beschreibe(baum: Stammbaum, adresse: string): string | undefined {
  const pfad = adresse.split("?")[0]!;
  const id = pfad === "/baum" ? startpersonId(baum) : personAus(pfad);
  const person = id ? baum.personen[id] : undefined;
  if (person && imBaum(pfad)) return `Zurück zum Stammbaum von ${kurzName(person)}`;
  const [, ansicht, zu] = /^\/(faecher|zeitleiste|buch|aelteste)\/(.+)$/.exec(pfad) ?? [];
  const wer = zu && baum.personen[zu];
  if (wer) return `Zurück ${{ faecher: "zu den Schaubildern", zeitleiste: "zur Zeitleiste", buch: "zum Familienbuch", aelteste: "zu den ältesten Vorfahren" }[ansicht as "buch"]} von ${kurzName(wer)}`;
  const hof = matchPath("/hof/:name", pfad)?.params.name;
  // Formulare überspringen: Dorthin will niemand zurück.
  if (person && matchPath("/person/:id", pfad)) return `Zurück zu ${kurzName(person)}`;
  return SEITEN[pfad] ?? (
    pfad.startsWith("/anfang") ? "Zurück zum Eintragen"
    :     pfad.startsWith("/verwandt") ? "Zurück zu „Wie sind wir verwandt?“"
    : pfad.startsWith("/kette") ? "Zurück zur Händedruck-Kette"
    : hof ? `Zurück zum Hof ${hof}`
    : pfad.startsWith("/mitbau/") ? "Zurück zum Durchsehen"
    : pfad.startsWith("/film") ? "Zurück zum Familienfilm"
    : undefined
  );
}

/** Wohin „Zurück“ führt: `schritte` im Browser-Verlauf. Gelöschte Personen und Formulare werden übersprungen. */
export function zurueckZiel(baum: Stammbaum, { halte, stelle }: Weg): { text: string; schritte: number; pfad: string } | undefined {
  const hier = halte[stelle]?.pfad;
  for (let i = stelle - 1; i >= 0; i--) {
    const text = beschreibe(baum, halte[i]!.pfad);
    if (text && halte[i]!.pfad !== hier) return { text, schritte: i - stelle, pfad: halte[i]!.pfad };
  }
  return undefined;
}

/** Aus einem Formular hinaus. Es kann mehrmals hintereinander im Verlauf stehen, etwa nach einem Doppelklick auf „Bearbeiten“. */
export function schritteHinaus({ halte, stelle }: Weg): number | undefined {
  const formular = halte[stelle]?.pfad.split("?")[0];
  for (let i = stelle - 1; i >= 0; i--) if (halte[i]!.pfad.split("?")[0] !== formular) return i - stelle;
  return undefined;
}

/** Nach dem Löschen: zurück bis vor alles, was nur zu dieser Person gehört. */
export function schritteVorbei({ halte, stelle }: Weg, personId: string): number | undefined {
  for (let i = stelle - 1; i >= 0; i--) if (!halte[i]!.pfad.includes(personId)) return i - stelle;
  return undefined;
}

export const WegKontext = createContext<Weg>({ halte: [], stelle: -1, spur: [] });
export const useWeg = () => useContext(WegKontext);

/** Von Hand eingegebene Adressen haben alle dieselbe Kennung „default“; erst mit der Adresse ist sie eindeutig. */
export const stelleImVerlauf = ({ key, pathname }: { key: string; pathname: string }) => `${key} ${pathname}`;

const gemerkt = new Map<string, unknown>();

/**
 * Wie `useState`, aber beim Zurückgehen ist der Wert wieder da. Gilt je Eintrag im Verlauf: Wer dieselbe Seite neu
 * öffnet, beginnt frisch.
 */
export function useGemerkt<T>(name: string, anfang: T | (() => T)): [T, (wert: T) => void] {
  const schluessel = `${stelleImVerlauf(useLocation())} ${name}`;
  const [wert, setze] = useState<T>(() =>
    gemerkt.has(schluessel) ? (gemerkt.get(schluessel) as T) : anfang instanceof Function ? anfang() : anfang,
  );
  return [
    wert,
    (neu) => {
      gemerkt.set(schluessel, neu);
      setze(neu);
    },
  ];
}

/** Für Werte, die sich beim Ziehen ständig ändern und nichts neu zeichnen sollen. */
export function useMerkzettel<T>(name: string): { lies: () => T | undefined; schreibe: (wert: T) => void } {
  const schluessel = `${stelleImVerlauf(useLocation())} ${name}`;
  return {
    lies: () => gemerkt.get(schluessel) as T | undefined,
    schreibe: (wert) => void gemerkt.set(schluessel, wert),
  };
}
