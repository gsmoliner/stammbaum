import { useEffect, useState } from "react";
import { findeGesichter, ladeGewichte, type Werkzeug } from "@/lib/gesichtsfinder";
import type { Antwort, Auftrag } from "@/lib/gesichtswerker";
import type { Fotogesichter } from "@/model/gesichter";

/**
 * Findet Gesichter auf Fotos, damit Augen und Kinn gleich hoch stehen. Alles geschieht im Browser, kein Foto verlässt das
 * Gerät. Erkannt wird nur, wo ein Gesicht ist, nicht wem es gehört. Gesucht wird im Hintergrund; ältere Geräte können das
 * nicht, dort sucht die Seite selbst und steht beim ersten Foto kurz still.
 */
let werkzeug: Promise<Werkzeug> | undefined;
const hole = () => (werkzeug ??= lade().catch((fehler: unknown) => {
  werkzeug = undefined;
  throw fehler;
}));

async function lade(): Promise<Werkzeug> {
  const f = await import("@vladmandic/face-api");
  await ladeGewichte(f);
  return f;
}

async function sucheInDerSeite(adresse: string): Promise<Fotogesichter> {
  const f = await hole();
  const bild = new Image();
  bild.src = adresse;
  await bild.decode();
  return { breite: bild.naturalWidth, hoehe: bild.naturalHeight, gesichter: await findeGesichter(f, bild) };
}

type Hintergrund = (bild: ImageBitmap) => Promise<Fotogesichter>;
/** `undefined` als Ergebnis: Hier geht es nicht im Hintergrund. */
let hintergrund: Promise<Hintergrund | undefined> | undefined;
/** Länger als Laden und Anlaufen bei schlechtem Netz; danach gilt der Hintergrund als hängengeblieben. */
const GEDULD = 60_000;
/** Je Foto; üblich ist unter einer Sekunde. Verliert der Browser den Grafikteil, käme sonst nie eine Antwort. */
const GEDULD_JE_FOTO = 20_000;

function starteHintergrund(): Promise<Hintergrund | undefined> {
  return new Promise((ja) => {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") return ja(undefined);
    let werker: Worker;
    try {
      werker = new Worker(new URL("./gesichtswerker.ts", import.meta.url), { type: "module" });
    } catch {
      return ja(undefined);
    }
    const wartend = new Map<number, { fertig: (daten: Fotogesichter) => void; fehler: (grund: Error) => void }>();
    let nummer = 0;
    const gibAuf = () => {
      clearTimeout(uhr);
      werker.terminate();
      hintergrund = Promise.resolve(undefined);
      ja(undefined);
      for (const { fehler } of wartend.values()) fehler(new Error("Hintergrund beendet"));
      wartend.clear();
    };
    const uhr = setTimeout(gibAuf, GEDULD);
    werker.onerror = gibAuf;
    werker.onmessageerror = gibAuf;
    werker.onmessage = ({ data }: MessageEvent<Antwort>) => {
      if (data.art === "fehlt") return gibAuf();
      if (data.art === "bereit") {
        clearTimeout(uhr);
        return ja((bild) => new Promise((fertig, fehler) => {
          const frist = setTimeout(gibAuf, GEDULD_JE_FOTO);
          wartend.set(++nummer, {
            fertig: (daten) => (clearTimeout(frist), fertig(daten)),
            fehler: (grund) => (clearTimeout(frist), fehler(grund)),
          });
          werker.postMessage({ nummer, bild } satisfies Auftrag, [bild]);
        }));
      }
      const wer = wartend.get(data.nummer);
      wartend.delete(data.nummer);
      if (data.art === "fertig") wer?.fertig(data.daten);
      else wer?.fehler(new Error("Gesichtssuche im Hintergrund"));
    };
  });
}

async function suche(adresse: string): Promise<Fotogesichter> {
  const imHintergrund = await (hintergrund ??= starteHintergrund());
  if (imHintergrund) {
    try {
      return await imHintergrund(await createImageBitmap(await (await fetch(adresse)).blob()));
    } catch {
      // Dann noch einmal wie auf älteren Geräten.
    }
  }
  // Auch hier nicht ewig warten: Alle weiteren Fotos stehen dahinter an.
  let frist: ReturnType<typeof setTimeout> | undefined;
  const zuLang = new Promise<never>((_, nein) => (frist = setTimeout(() => nein(new Error("Gesichtssuche hängt")), GEDULD)));
  return Promise.race([sucheInDerSeite(adresse), zuLang]).finally(() => clearTimeout(frist));
}

/** Je Gerät gemerkt, denn die Suche dauert je Foto bis zu einer halben Sekunde. Die Kennung wechselt mit dem Foto. */
const MERKER = "gesichter-1 ";
const gefunden = new Map<string, Fotogesichter>();

/** Was auf diesem Gerät schon gefunden wurde. */
export function bekannteGesichter(id: string): Fotogesichter | undefined {
  const da = gefunden.get(id);
  if (da) return da;
  try {
    const text = localStorage.getItem(MERKER + id);
    if (!text) return undefined;
    const daten = JSON.parse(text) as Fotogesichter;
    gefunden.set(id, daten);
    return daten;
  } catch {
    return undefined;
  }
}

function merke(id: string, daten: Fotogesichter) {
  gefunden.set(id, daten);
  try {
    localStorage.setItem(MERKER + id, JSON.stringify(daten));
  } catch {
    // Dann wird beim nächsten Mal noch einmal gesucht.
  }
}

/** Ohne Internet oder bei einem kaputten Bild; beim nächsten Öffnen der App wird es wieder versucht. */
const misslungen = new Set<string>();
/** Nur eine Suche auf einmal, und jedes Foto nur einmal, auch wenn die Ansicht inzwischen wechselt. */
let schlange: Promise<void> = Promise.resolve();
const angestellt = new Map<string, Promise<void>>();

function stelleAn({ id, adresse }: { id: string; adresse: string }): Promise<void> {
  const schon = angestellt.get(id);
  if (schon) return schon;
  const fertig = (schlange = schlange.then(() => suche(adresse)).then((daten) => merke(id, daten), () => void misslungen.add(id)).finally(() => angestellt.delete(id)));
  angestellt.set(id, fertig);
  return fertig;
}

/** Sucht auf diesen Fotos, was noch nicht bekannt ist. Wahr, solange noch etwas fehlt. */
export function useGesichter(fotos: { id: string; adresse: string }[]): boolean {
  const [, zaehle] = useState(0);
  const offen = fotos.filter((f) => !misslungen.has(f.id) && !bekannteGesichter(f.id));
  const auftrag = offen.map((f) => f.id).join(" ");
  useEffect(() => {
    let gilt = true;
    for (const foto of offen) void stelleAn(foto).then(() => gilt && zaehle((n) => n + 1));
    return () => {
      gilt = false;
    };
    // `auftrag` steht für die Liste, die bei jedem Zeichnen neu entsteht.
  }, [auftrag]); // eslint-disable-line react-hooks/exhaustive-deps
  return offen.length > 0;
}
