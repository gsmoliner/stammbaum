import merkmaleDatei from "@vladmandic/face-api/model/face_landmark_68_tiny_model.bin?url";
import merkmaleListe from "@vladmandic/face-api/model/face_landmark_68_tiny_model-weights_manifest.json";
import sucheDatei from "@vladmandic/face-api/model/tiny_face_detector_model.bin?url";
import sucheListe from "@vladmandic/face-api/model/tiny_face_detector_model-weights_manifest.json";
import type { Gesicht } from "@/model/gesichter";

/** Gemeinsam für den Hintergrund (`gesichtswerker.ts`) und, wo der nicht geht, für die Seite selbst (`gesichtssuche.ts`). */
export type Werkzeug = typeof import("@vladmandic/face-api");

export async function ladeGewichte(f: Werkzeug): Promise<void> {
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
}

/** Seitenlänge, auf die das Foto zum Suchen verkleinert wird. Große Gesichter findet die Suche eher im kleinen Bild. */
const GROESSEN = [416, 224];
const SICHER = 0.4;

export async function findeGesichter(f: Werkzeug, bild: Parameters<Werkzeug["detectAllFaces"]>[0]): Promise<Gesicht[]> {
  for (const inputSize of GROESSEN) {
    const funde = await f.detectAllFaces(bild, new f.TinyFaceDetectorOptions({ inputSize, scoreThreshold: SICHER })).withFaceLandmarks(true);
    const gesichter = funde.map(({ landmarks }): Gesicht => {
      const augen = [...landmarks.getLeftEye(), ...landmarks.getRightEye()];
      const rand = landmarks.getJawOutline();
      const y = augen.reduce((summe, p) => summe + p.y, 0) / augen.length;
      return { x: Math.round((rand[0]!.x + rand.at(-1)!.x) / 2), y: Math.round(y), kinn: Math.round(rand[8]!.y - y) };
    }).filter((g) => g.kinn > 0);
    if (gesichter.length) return gesichter.sort((a, b) => b.kinn - a.kinn);
  }
  return [];
}
