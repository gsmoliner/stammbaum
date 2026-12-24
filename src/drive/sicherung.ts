import { inDenPapierkorb, inhalt, JSON_ART, ladeHoch, legeOrdnerAn, ORDNER, suche, type Datei } from "@/drive/dateien";
import { exportiereGedcom } from "@/gedcom/export";
import type { Stammbaum } from "@/model/typen";
import { pruefeStammbaum } from "@/speicher/ablage";
import { version } from "../../package.json";

const BEHALTEN = 12;
const WOCHE = 7 * 24 * 60 * 60 * 1000;
const NAME = /^stammbaum-\d{4}-\d\d-\d\d-\d{4}(?:-(hier|dort))?\.(json|ged)$/;

export interface Sicherung {
  id: string;
  zeit: string;
  /** Aufgehoben, weil die andere Fassung gelten sollte: von diesem Gerät oder aus Google Drive. */
  woher?: "hier" | "dort";
}

async function dateien(ordner: string): Promise<Datei[]> {
  const [unterordner] = await suche({ name: "Sicherungen", ordner, art: ORDNER });
  if (!unterordner) return [];
  const alle = await suche({ ordner: unterordner.id });
  // Der Name beginnt mit dem Zeitpunkt und sortiert damit richtig, auch wenn jemand eine Datei anfasst.
  return alle.filter((d) => NAME.test(d.name)).sort((a, b) => b.name.localeCompare(a.name));
}

/** Vorhandene Sicherungen, neueste zuerst. */
export async function sicherungen(ordner: string): Promise<Sicherung[]> {
  return (await dateien(ordner))
    .filter((d) => d.name.endsWith(".json"))
    .map((d) => {
      const woher = NAME.exec(d.name)?.[1] as Sicherung["woher"];
      return { id: d.id, zeit: d.createdTime!, ...(woher && { woher }) };
    });
}

/** Ordner „Sicherungen“; wird bei Bedarf angelegt. */
async function sicherungsordner(ordner: string): Promise<string> {
  const [vorhanden] = await suche({ name: "Sicherungen", ordner, art: ORDNER });
  return (vorhanden ?? (await legeOrdnerAn("Sicherungen", ordner))).id;
}

/** Hebt die Datei auf, bevor sie in einem neueren Aufbau gespeichert wird. Zählt nicht zu den 12 und bleibt liegen. */
export async function hebeAuf(ordner: string, roh: string): Promise<void> {
  const name = `stammbaum-vor-umstellung-${new Date().toISOString().slice(0, 10)}.json`;
  await ladeHoch({ name, parents: [await sicherungsordner(ordner)] }, roh, JSON_ART);
}

export async function sichere(ordner: string, baum: Stammbaum, woher?: Sicherung["woher"]): Promise<void> {
  const alte = await dateien(ordner);
  const ziel = await sicherungsordner(ordner);
  const jetzt = new Date();
  const z = (n: number) => String(n).padStart(2, "0");
  const name = `stammbaum-${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}-${z(jetzt.getHours())}${z(jetzt.getMinutes())}${woher ? `-${woher}` : ""}`;
  // JSON zuletzt: Nur vollständige Paare erscheinen in der Liste.
  await ladeHoch({ name: `${name}.ged`, parents: [ziel] }, exportiereGedcom(baum, version), "text/plain");
  await ladeHoch({ name: `${name}.json`, parents: [ziel] }, JSON.stringify(baum), JSON_ART);

  // Erst nach dem Gelingen aufräumen, damit nie weniger Sicherungen übrig bleiben als vorher.
  for (const endung of [".ged", ".json"]) {
    const ueberzaehlig = alte.filter((d) => d.name.endsWith(endung)).slice(BEHALTEN - 1);
    for (const d of ueberzaehlig) await inDenPapierkorb(d.id);
  }
}

export async function sichereWennFaellig(ordner: string, baum: Stammbaum): Promise<void> {
  const letzte = (await sicherungen(ordner)).find((s) => !s.woher);
  if (!letzte || Date.now() - Date.parse(letzte.zeit) > WOCHE) await sichere(ordner, baum);
}

export async function ladeSicherung(id: string): Promise<Stammbaum> {
  return pruefeStammbaum(JSON.parse(await inhalt(id)));
}
