import { useState } from "react";
import { merkeBeitrag, vergissBeitrag } from "@/lib/beitraege";
import { verkleinere } from "@/lib/bild";
import { briefkasten, BriefkastenFehler } from "@/lib/briefkasten";
import { packeAntwort } from "@/lib/ergaenzungspaket";
import { gastImFenster } from "@/lib/gast";
import type { Schlitz } from "@/lib/paket";
import { neuesGeheimnis, versiegle } from "@/lib/umschlag";
import { kurzName } from "@/model/abfragen";
import type { Personenantwort } from "@/model/ergaenzung";
import type { Stammbaum } from "@/model/typen";

interface Inhalt {
  personId: string;
  von: string;
  quelle: string;
  hinweis: string;
  /** `fotos` darin nennt die Kennungen in der Reihenfolge von `fotos`. */
  angaben: Personenantwort;
}

const VORSCHAU = 240;

const alsAdresse = (blob: Blob) =>
  new Promise<string>((ja, nein) => {
    const leser = new FileReader();
    leser.onload = () => ja(leser.result as string);
    leser.onerror = () => nein(leser.error ?? new Error("Unlesbar"));
    leser.readAsDataURL(blob);
  });

/**
 * Schickt einen Vorschlag an den Eigentümer und merkt ihn für den Gast selbst. `brief` bei einem zweiten Versuch
 * gleich lassen: Kam der erste doch an, liegt der Vorschlag trotzdem nur einmal da.
 */
export async function schickeVorschlag(schlitz: Schlitz, brief: string, { angaben, ...rest }: Inhalt, fotos = new Map<string, Blob>()): Promise<void> {
  const zeit = new Date().toISOString();
  const paket = await packeAntwort({ schemaVersion: 1, zeit, ...rest, personen: [angaben] }, fotos);
  await briefkasten.schickeBrief(schlitz.kennung, brief, await versiegle(paket, schlitz.schluessel, schlitz.kennung));
  const bilder = await Promise.all([...fotos.values()].map(async (f) => alsAdresse(await verkleinere(f, VORSCHAU)))).catch(() => [...fotos.keys()].map(() => ""));
  merkeBeitrag({
    brief, zeit, personId: rest.personId, angaben: { ...angaben, fotos: [] },
    ...(rest.hinweis.trim() && { hinweis: rest.hinweis.trim() }),
    ...(bilder.length && { bilder }),
  });
}

export function vorschlagsfehler(fehler: unknown): string {
  const grund = fehler instanceof BriefkastenFehler ? fehler.grund : "netz";
  return grund === "ungueltig" || grund === "fehlt" ? "Über diesen Link lässt sich gerade nichts vorschlagen. Bitte lade die Seite neu oder melde dich direkt in der Familie."
    : grund === "gross" ? "Das ist zu viel auf einmal. Bitte schick es in zwei Teilen oder nimm ein Foto weg."
    : grund === "zuoft" ? "Heute sind schon sehr viele Vorschläge angekommen. Bitte versuche es morgen noch einmal."
    : "Das Abschicken hat nicht geklappt. Deine Eingaben sind noch da, bitte versuche es noch einmal.";
}

/** Nimmt einen eigenen Eintrag samt allem, was daran hängt, wieder zurück. Geht nur im Mitbau-Link. */
export async function nimmZurueck(schlitz: Schlitz, briefe: string[]): Promise<void> {
  for (const zurueck of briefe) {
    const paket = await packeAntwort({ schemaVersion: 1, zeit: new Date().toISOString(), zurueck, hinweis: "", personen: [] }, new Map());
    await briefkasten.schickeBrief(schlitz.kennung, neuesGeheimnis(), await versiegle(paket, schlitz.schluessel, schlitz.kennung));
    vergissBeitrag(zurueck);
  }
}

/** Wer zu mehreren Personen etwas weiß, schreibt den Namen nur einmal. */
const VON = "vorschlag-von";

/** Name des Gasts: zuletzt eingetragen, sonst der, den er unter „Wer bist du?“ gewählt hat. */
export function useAbsender(baum: Stammbaum, fest?: string): [string, (von: string) => void] {
  const [von, setzeVon] = useState(() => {
    const selbst = baum.personen[gastImFenster()?.ich ?? ""];
    return sessionStorage.getItem(VON) ?? (selbst ? kurzName(selbst) : "");
  });
  // Der Mitbau-Link gehört schon jemandem.
  return [fest ?? von, (neu) => { sessionStorage.setItem(VON, neu); setzeVon(neu); }];
}
