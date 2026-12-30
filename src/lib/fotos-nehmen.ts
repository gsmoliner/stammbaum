import { useState } from "react";
import { verkleinere } from "@/lib/bild";
import { neueId } from "@/model/bearbeiten";
import { fuegeFotosHinzu } from "@/model/fotos";
import { fuegeHoffotosHinzu } from "@/model/hoefe";
import type { Person } from "@/model/typen";
import type { Fotoeintrag } from "@/speicher/fotos";
import { useStand } from "@/stand/kontext";

/** Nimmt ausgewählte Bilddateien für eine Person oder einen Hof auf; `meldung` sagt, was gerade geschieht oder nicht ging. */
export function useFotosNehmen({ person, hof = "" }: { person?: Person; hof?: string }): { nimm: (dateien: File[]) => Promise<void>; meldung: string } {
  const { fotos, aendere } = useStand();
  const [meldung, setzeMeldung] = useState("");
  const nimm = async (dateien: File[]) => {
    if (!dateien.length) return;
    setzeMeldung(dateien.length === 1 ? "Foto wird vorbereitet …" : `${dateien.length} Fotos werden vorbereitet …`);
    const neue: Fotoeintrag[] = [];
    const nicht: string[] = [];
    for (const datei of dateien) {
      try {
        neue.push({ id: neueId("m"), klein: await verkleinere(datei), offen: true, original: { daten: datei, name: datei.name } });
      } catch {
        nicht.push(datei.name);
      }
    }
    try {
      await fotos.lege(neue);
    } catch {
      return setzeMeldung("Die Fotos ließen sich nicht speichern. Vielleicht ist der Speicher dieses Browsers voll.");
    }
    if (neue.length) {
      aendere(neue.length === 1 ? "Foto hinzugefügt" : `${neue.length} Fotos hinzugefügt`, (stand, wer) =>
        person
          ? fuegeFotosHinzu(stand, neue.map((n) => ({ id: n.id, dateiname: n.original!.name, personId: person.id })), wer)
          : fuegeHoffotosHinzu(stand, hof, neue.map((n) => ({ id: n.id, dateiname: n.original!.name })), wer),
      );
    }
    setzeMeldung(nicht.length ? `Dieses Bildformat kennt der Browser nicht: ${nicht.join(", ")}` : "");
  };
  return { nimm, meldung };
}
