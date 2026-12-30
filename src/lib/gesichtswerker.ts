import * as f from "@vladmandic/face-api";
import { findeGesichter, ladeGewichte } from "@/lib/gesichtsfinder";
import type { Fotogesichter } from "@/model/gesichter";

/** Sucht Gesichter im Hintergrund (Web Worker), damit die Seite dabei bedienbar bleibt. Läuft nur im Browser des Nutzers. */
export type Auftrag = { nummer: number; bild: ImageBitmap };
/** `bereit`: Dieses Gerät kann es. `fehlt`: Hier geht es nicht, die Seite muss selbst suchen. */
export type Antwort = { art: "bereit" } | { art: "fehlt" } | { art: "fertig"; nummer: number; daten: Fotogesichter } | { art: "fehler"; nummer: number };

const melde = (antwort: Antwort) => self.postMessage(antwort);

// Im Hintergrund gibt es keine Bild- und Zeichenelemente; die Bibliothek fragt trotzdem nach ihnen. Gesucht wird in Zahlen.
class Keins {}
const keins = () => { throw new Error("im Hintergrund nicht vorhanden"); };
f.env.setEnv({
  Canvas: OffscreenCanvas, CanvasRenderingContext2D: OffscreenCanvasRenderingContext2D, Image: Keins, ImageData, Video: Keins,
  createCanvasElement: () => new OffscreenCanvas(1, 1), createImageElement: keins, createVideoElement: keins, fetch: self.fetch.bind(self), readFile: keins,
} as unknown as Parameters<typeof f.env.setEnv>[0]);

// Beides fehlt in den mitgelieferten Typen.
const rechner = f.tf as unknown as { ready: () => Promise<void>; getBackend: () => string };

async function starte() {
  await rechner.ready();
  // Ohne Grafikchip dauerte es im Hintergrund Minuten; dann lieber wie bisher in der Seite.
  if (rechner.getBackend() !== "webgl") throw new Error("kein webgl");
  await ladeGewichte(f);
}
const bereit = starte().then(() => (melde({ art: "bereit" }), true), () => (melde({ art: "fehlt" }), false));

self.onmessage = async ({ data: { nummer, bild } }: MessageEvent<Auftrag>) => {
  if (!(await bereit)) return;
  try {
    const { width: breite, height: hoehe } = bild;
    const stift = new OffscreenCanvas(breite, hoehe).getContext("2d")!;
    stift.drawImage(bild, 0, 0);
    const zahlen = f.tf.browser.fromPixels(stift.getImageData(0, 0, breite, hoehe));
    try {
      melde({ art: "fertig", nummer, daten: { breite, hoehe, gesichter: await findeGesichter(f, zahlen as unknown as Parameters<typeof findeGesichter>[1]) } });
    } finally {
      zahlen.dispose();
    }
  } catch {
    melde({ art: "fehler", nummer });
  } finally {
    bild.close();
  }
};
