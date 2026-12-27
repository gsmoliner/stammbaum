import merkmaleDatei from "@vladmandic/face-api/model/face_landmark_68_tiny_model.bin?url";
import merkmaleListe from "@vladmandic/face-api/model/face_landmark_68_tiny_model-weights_manifest.json";
import sucheDatei from "@vladmandic/face-api/model/tiny_face_detector_model.bin?url";
import sucheListe from "@vladmandic/face-api/model/tiny_face_detector_model-weights_manifest.json";
import { useEffect, useState } from "react";
import type { Fotogesichter, Gesicht } from "@/model/gesichter";

/**
 * Findet Gesichter auf Fotos, damit Augen und Kinn gleich hoch stehen. Alles geschieht im Browser, kein Foto verlässt das
 * Gerät. Erkannt wird nur, wo ein Gesicht ist, nicht wem es gehört.
 */
type Werkzeug = typeof import("@vladmandic/face-api");

let werkzeug: Promise<Werkzeug> | undefined;
const hole = () => (werkzeug ??= lade().catch((fehler: unknown) => {
  werkzeug = undefined;
  throw fehler;
}));

async function lade(): Promise<Werkzeug> {
  const f = await import("@vladmandic/face-api");
  const gewichte = async (liste: typeof sucheListe | typeof merkmaleListe, datei: string) => {
    const holeDatei = f.tf.io.weightsLoaderFactory(async (pfade) => Promise.all(pfade.map(async () => {
      const antwort = await fetch(datei);
      if (!antwort.ok) throw new Error(`Gesichtssuche: ${antwort.status}`);
      return antwort.arrayBuffer();
    })));
    return holeDatei(liste as Parameters<typeof holeDatei>[0]);
  };
  const [suche, merkmale] = await Promise.all([gewichte(sucheListe, sucheDatei), gewichte(merkmaleListe, merkmaleDatei)]);
  f.nets.tinyFaceDetector.loadFromWeightMap(suche);
  f.nets.faceLandmark68TinyNet.loadFromWeightMap(merkmale);
  return f;
}

/** Seitenlänge, auf die das Foto zum Suchen verkleinert wird. Große Gesichter findet die Suche eher im kleinen Bild. */
const GROESSEN = [416, 224];
const SICHER = 0.4;

async function suche(adresse: string): Promise<Fotogesichter> {
  const f = await hole();
  const bild = new Image();
  bild.src = adresse;
  await bild.decode();
  const masse = { breite: bild.naturalWidth, hoehe: bild.naturalHeight };
  for (const inputSize of GROESSEN) {
    const funde = await f.detectAllFaces(bild, new f.TinyFaceDetectorOptions({ inputSize, scoreThreshold: SICHER })).withFaceLandmarks(true);
    const gesichter = funde.map(({ landmarks }): Gesicht => {
      const augen = [...landmarks.getLeftEye(), ...landmarks.getRightEye()];
      const rand = landmarks.getJawOutline();
      const y = augen.reduce((summe, p) => summe + p.y, 0) / augen.length;
      return { x: Math.round((rand[0]!.x + rand.at(-1)!.x) / 2), y: Math.round(y), kinn: Math.round(rand[8]!.y - y) };
    }).filter((g) => g.kinn > 0);
    if (gesichter.length) return { ...masse, gesichter: gesichter.sort((a, b) => b.kinn - a.kinn) };
  }
  return { ...masse, gesichter: [] };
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
