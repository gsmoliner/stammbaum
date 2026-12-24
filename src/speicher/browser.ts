import type { Hinweis } from "@/gedcom/import";
import type { Fotoeintrag, Fotolager } from "@/speicher/fotos";
import { Konflikt, pruefeStammbaum, type Ablage, type Geladen } from "@/speicher/ablage";

const LAGER = "stand";
const FOTOLAGER = "fotos";

let datenbank: Promise<IDBDatabase> | undefined;

/** Eine Verbindung für alle Zugriffe: Beim Schließen des Fensters zählt jede Millisekunde. */
function oeffne(): Promise<IDBDatabase> {
  datenbank ??= new Promise<IDBDatabase>((ja, nein) => {
    const anfrage = indexedDB.open("stammbaum", 2);
    anfrage.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) anfrage.result.createObjectStore(LAGER);
      if (oldVersion < 2) anfrage.result.createObjectStore(FOTOLAGER, { keyPath: "id" });
    };
    anfrage.onsuccess = () => {
      const db = anfrage.result;
      // Sonst blockiert dieses Fenster eine neuere Fassung der App in einem anderen.
      db.onversionchange = () => {
        db.close();
        datenbank = undefined;
      };
      db.onclose = () => (datenbank = undefined);
      ja(db);
    };
    anfrage.onerror = () => nein(anfrage.error);
    anfrage.onblocked = () => nein(new Error("Speicher ist durch ein anderes Fenster gesperrt"));
  });
  datenbank.catch(() => (datenbank = undefined));
  return datenbank;
}

/** Führt `arbeit` in einer Transaktion aus und wartet, bis der Browser sie wirklich abgeschlossen hat. */
async function transaktion<T>(modus: IDBTransactionMode, arbeit: (lager: IDBObjectStore, ergebnis: (wert: T) => void) => void, name = LAGER) {
  const db = await oeffne();
  return new Promise<T | undefined>((ja, nein) => {
    let wert: T | undefined;
    const t = db.transaction(name, modus);
    t.oncomplete = () => ja(wert);
    t.onabort = t.onerror = () => nein(t.error);
    arbeit(t.objectStore(name), (w) => (wert = w));
  });
}

const lies = <T>(schluessel: string) =>
  transaktion<T>("readonly", (lager, ergebnis) => {
    const anfrage = lager.get(schluessel) as IDBRequest<T>;
    anfrage.onsuccess = () => ergebnis(anfrage.result);
  });

const schreibe = (schluessel: string, wert: unknown) =>
  transaktion<void>("readwrite", (lager) => void lager.put(wert, schluessel));

/** Stammbaum im Speicher dieses Browsers. */
export const browserAblage: Ablage = {
  async lade() {
    const gefunden = await lies<Geladen>("baum");
    return gefunden && { ...gefunden, baum: pruefeStammbaum(gefunden.baum) };
  },

  async speichere(baum, version) {
    const neu = crypto.getRandomValues(new Uint32Array(3)).join("-");
    // Prüfen und Schreiben in einer Transaktion: Zwei Fenster können sich so nicht überschreiben.
    const geschrieben = await transaktion<boolean>("readwrite", (lager, ergebnis) => {
      const anfrage = lager.get("baum") as IDBRequest<Geladen | undefined>;
      anfrage.onsuccess = () => {
        const passt = anfrage.result?.version === version;
        if (passt) lager.put({ baum, version: neu } satisfies Geladen, "baum");
        ergebnis(passt);
      };
    });
    if (!geschrieben) throw new Konflikt("Inzwischen anderswo gespeichert");
    return neu;
  },
};

/** Womit der Stammbaum in diesem Browser verbunden ist und was davon zuletzt übereinstimmte. */
export interface Verbindung {
  email: string;
  dateiId: string;
  /** Fassung in der Ferne beim letzten Abgleich. */
  fern: string;
  /** Fassung in diesem Browser, die ihr entspricht. Weicht die aktuelle ab, gibt es noch Ungesichertes. */
  lokal: string;
  /** Wann zuletzt alles in der Ferne lag, und der jüngste Eintrag im Verlauf darin. Fehlt bei älteren. */
  gesichert?: { zeit: string; bis: string };
}

export const verbindung = {
  lade: () => lies<Verbindung>("verbindung"),
  speichere: (wert: Verbindung | undefined) => schreibe("verbindung", wert),
};

/** Zuletzt mit der Ferne übereinstimmender Stand. Nur damit zeigt sich später, wer was geändert hat. */
export const basis = {
  lade: async () => {
    const gefunden = await lies<Geladen>("basis");
    return gefunden && { ...gefunden, baum: pruefeStammbaum(gefunden.baum) };
  },
  speichere: (wert: Geladen | undefined) => schreibe("basis", wert),
};

/** Offene Punkte aus dem Einlesen. Sie sind Arbeitsnotizen dieses Browsers und kein Teil der Familiendaten. */
export const pruefliste = {
  lade: async () => (await lies<Hinweis[]>("pruefliste")) ?? [],
  speichere: (offen: Hinweis[]) => schreibe("pruefliste", offen),
};

/** Bilder im Speicher dieses Browsers. */
export const browserFotolager: Fotolager = {
  alle: async () =>
    (await transaktion<Fotoeintrag[]>(
      "readonly",
      (lager, ergebnis) => {
        const anfrage = lager.getAll() as IDBRequest<Fotoeintrag[]>;
        anfrage.onsuccess = () => ergebnis(anfrage.result);
      },
      FOTOLAGER,
    )) ?? [],
  lege: async (eintraege) => {
    await transaktion<void>("readwrite", (lager) => eintraege.forEach((e) => lager.put(e)), FOTOLAGER);
  },
};

export const fotostand = {
  lade: async () => (await lies<Record<string, string>>("fotostand")) ?? {},
  speichere: async (stand: Record<string, string>) => {
    await schreibe("fotostand", stand);
  },
};
