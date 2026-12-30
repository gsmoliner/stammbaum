import type { Hinweis } from "@/gedcom/import";
import type { Fotoeintrag, Fotolager } from "@/speicher/fotos";
import type { Stammbaum } from "@/model/typen";
import { Konflikt, pruefeStammbaum, type Ablage, type Geladen } from "@/speicher/ablage";

const LAGER = "stand";
const FOTOLAGER = "fotos";

/** Auf einem Gerät können zwei Stammbäume liegen: der eigene und einer, den jemand anderer führt. */
export type Bestand = "eigen" | "geteilt";
const DATENBANK: Record<Bestand, string> = { eigen: "stammbaum", geteilt: "stammbaum-geteilt" };
const MERKER = "bestand";

/** Gilt, bis die Seite neu lädt; so mischt sich beim Wechseln nie etwas vom einen in den anderen. */
export const bestand: Bestand = typeof localStorage !== "undefined" && localStorage.getItem(MERKER) === "geteilt" ? "geteilt" : "eigen";
export const andererBestand: Bestand = bestand === "eigen" ? "geteilt" : "eigen";

/** Öffnet beim nächsten Laden der Seite den gewählten Stammbaum. */
export function waehleBestand(neu: Bestand) {
  if (neu === "geteilt") localStorage.setItem(MERKER, neu);
  else localStorage.removeItem(MERKER);
}

let datenbank: Promise<IDBDatabase> | undefined;

const oeffneDatenbank = (name: string, zu: () => void = () => {}) =>
  new Promise<IDBDatabase>((ja, nein) => {
    const anfrage = indexedDB.open(name, 2);
    anfrage.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) anfrage.result.createObjectStore(LAGER);
      if (oldVersion < 2) anfrage.result.createObjectStore(FOTOLAGER, { keyPath: "id" });
    };
    anfrage.onsuccess = () => {
      const db = anfrage.result;
      // Sonst blockiert dieses Fenster eine neuere Fassung der App in einem anderen.
      db.onversionchange = () => {
        db.close();
        zu();
      };
      db.onclose = zu;
      ja(db);
    };
    anfrage.onerror = () => nein(anfrage.error);
    anfrage.onblocked = () => nein(new Error("Speicher ist durch ein anderes Fenster gesperrt"));
  });

/** Eine Verbindung für alle Zugriffe: Beim Schließen des Fensters zählt jede Millisekunde. */
function oeffne(): Promise<IDBDatabase> {
  datenbank ??= oeffneDatenbank(DATENBANK[bestand], () => (datenbank = undefined));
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
  /** Der Stammbaum gehört jemand anderem: dessen Name und die Sammeldateien, die er freigegeben hat. */
  geteilt?: { von: string; fotos: string[] };
}

export const verbindung = {
  lade: () => lies<Verbindung>("verbindung"),
  speichere: (wert: Verbindung | undefined) => schreibe("verbindung", wert),
};

/** `zuvor` steht nur nach dem Trennen darin: womit dieser Stand übereinstimmte. */
export type Basisstand = Geladen & { zuvor?: Verbindung };

/** Zuletzt mit der Ferne übereinstimmender Stand. Nur damit zeigt sich später, wer was geändert hat. */
export const basis = {
  lade: async () => {
    const gefunden = await lies<Basisstand>("basis");
    return gefunden && { ...gefunden, baum: pruefeStammbaum(gefunden.baum) };
  },
  speichere: (wert: Basisstand | undefined) => schreibe("basis", wert),
};

/** Offene Punkte aus dem Einlesen. Sie sind Arbeitsnotizen dieses Browsers und kein Teil der Familiendaten. */
export const pruefliste = {
  lade: async () => (await lies<Hinweis[]>("pruefliste")) ?? [],
  speichere: (offen: Hinweis[]) => schreibe("pruefliste", offen),
};

/** Alles, was ein anderes Fenster zuletzt in diesem Browser gespeichert hat. */
export interface Fensterstand extends Geladen {
  verbindung?: Verbindung;
  hinweise: Hinweis[];
}

/**
 * In einer Transaktion gelesen: Sonst könnte die Verbindung schon zu einer neueren Fassung gehören als der Stammbaum,
 * und der ältere ginge danach nach Google Drive.
 */
export async function liesFensterstand(): Promise<Fensterstand | undefined> {
  const alles = await transaktion<[Geladen | undefined, Verbindung | undefined, Hinweis[] | undefined]>("readonly", (lager, ergebnis) => {
    const [baum, verbunden, offen] = ["baum", "verbindung", "pruefliste"].map((s) => lager.get(s)) as [IDBRequest<Geladen | undefined>, IDBRequest<Verbindung | undefined>, IDBRequest<Hinweis[] | undefined>];
    // Die letzte der drei Anfragen, die anderen sind dann schon beantwortet.
    offen.onsuccess = () => ergebnis([baum.result, verbunden.result, offen.result]);
  });
  const [geladen, verbunden, hinweise = []] = alles ?? [];
  return geladen && { ...geladen, baum: pruefeStammbaum(geladen.baum), verbindung: verbunden, hinweise };
}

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

/** Für einen einzelnen Zugriff auf den anderen Bestand. */
async function imAnderen<T>(arbeit: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await oeffneDatenbank(DATENBANK[andererBestand]);
  try {
    return await arbeit(db);
  } finally {
    db.close();
  }
}

const liesAus = <T>(db: IDBDatabase, lager: string, schluessel?: string) =>
  new Promise<T>((ja, nein) => {
    const ort = db.transaction(lager, "readonly").objectStore(lager);
    const anfrage = (schluessel ? ort.get(schluessel) : ort.getAll()) as IDBRequest<T>;
    anfrage.onsuccess = () => ja(anfrage.result);
    anfrage.onerror = () => nein(anfrage.error);
  });

/** Was auf diesem Gerät außer dem geöffneten Stammbaum noch liegt. */
export const andererStammbaum = () =>
  imAnderen(async (db) => {
    const da = await liesAus<Geladen | undefined>(db, LAGER, "baum");
    return da && { titel: da.baum.meta.titel, verbindung: await liesAus<Verbindung | undefined>(db, LAGER, "verbindung") };
  });

/** Legt einen geteilten Stammbaum neben den eigenen. Vorhandenes überschreibt das nie. */
export const legeGeteiltenAn = (baum: Stammbaum, verbunden: Omit<Verbindung, "lokal">) =>
  imAnderen(
    (db) =>
      new Promise<void>((ja, nein) => {
        const lokal = crypto.getRandomValues(new Uint32Array(3)).join("-");
        const t = db.transaction(LAGER, "readwrite");
        const lager = t.objectStore(LAGER);
        t.oncomplete = () => ja();
        t.onabort = t.onerror = () => nein(t.error ?? new Error("Auf diesem Gerät liegt schon ein geteilter Stammbaum"));
        const anfrage = lager.get("baum");
        anfrage.onsuccess = () => {
          if (anfrage.result) return t.abort();
          const geladen: Geladen = { baum, version: lokal };
          lager.put(geladen, "baum");
          lager.put({ ...verbunden, lokal } satisfies Verbindung, "verbindung");
          lager.put({ baum, version: verbunden.fern } satisfies Geladen, "basis");
        };
      }),
  );

/**
 * Löscht den geöffneten Stammbaum von diesem Gerät, aber nur, wenn alles davon in Google Drive liegt. Geprüft wird in
 * derselben Transaktion am gespeicherten Stand, denn ein zweites Fenster könnte eben etwas geändert haben.
 */
export async function entferneVomGeraet(): Promise<boolean> {
  const db = await oeffne();
  return new Promise((ja, nein) => {
    let sicher = false;
    const t = db.transaction([LAGER, FOTOLAGER], "readwrite");
    t.oncomplete = () => ja(sicher);
    t.onabort = t.onerror = () => nein(t.error);
    const [stand, bilder] = [t.objectStore(LAGER), t.objectStore(FOTOLAGER)];
    const baum = stand.get("baum") as IDBRequest<Geladen | undefined>;
    const verbunden = stand.get("verbindung") as IDBRequest<Verbindung | undefined>;
    const fotos = bilder.getAll() as IDBRequest<Fotoeintrag[]>;
    // Die letzte der drei Anfragen, die anderen sind dann schon beantwortet.
    fotos.onsuccess = () => {
      sicher = !!baum.result && verbunden.result?.lokal === baum.result.version && !fotos.result.some((f) => f.offen || f.original);
      if (!sicher) return;
      stand.clear();
      bilder.clear();
    };
  });
}
