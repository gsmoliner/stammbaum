import { useCallback, useEffect, useMemo, useState } from "react";
import type { Abgleich, Fernzustand } from "@/drive/abgleich";
import { DriveAblage } from "@/drive/ablage";
import { ladeGoogle, zugang } from "@/drive/anmeldung";
import { ladeSicherung, sichere, sicherungen } from "@/drive/sicherung";
import type { Stammbaum } from "@/model/typen";
import { verbindung } from "@/speicher/browser";
import type { DriveZugang, Stand } from "@/stand/kontext";

const NEUER_VERSUCH = 30_000;

/** Ein geöffnetes Formular hält eine Kopie der Person; ein Austausch darunter ginge beim Speichern verloren. */
const keinFormularOffen = () => !window.location.hash.endsWith("/bearbeiten");

async function ordner(): Promise<string> {
  const id = await new DriveAblage((await verbindung.lade())?.dateiId).ordner();
  if (!id) throw new Error("Ordner fehlt");
  return id;
}

/** Verbindet den Abgleich mit der Oberfläche. Ohne `abgleich` (Beispiel) geschieht nichts. */
export function useDrive(
  abgleich: Abgleich | undefined,
  baum: Stammbaum,
  uebernimm: (baum: Stammbaum) => void,
  ersetze: Stand["ersetze"],
): { bereit: boolean; drive?: DriveZugang } {
  const [zustand, setzeZustand] = useState<Fernzustand | undefined>(abgleich?.jetzt);
  // Ist die Anmeldung noch gültig, zuerst den neuesten Stand holen und erst dann anzeigen.
  const [bereit, setzeBereit] = useState(() => !abgleich || !zugang());

  useEffect(() => {
    if (!abgleich) return;
    abgleich.beobachte(setzeZustand, uebernimm);
    // Vorab laden, siehe `ladeGoogle`. Ein Fehler zeigt sich beim Klick.
    if (zugang()) void abgleich.verbinde().then(() => setzeBereit(true));
    else ladeGoogle().catch(() => {});
    return () => abgleich.beobachte(() => {}, () => {});
  }, [abgleich, uebernimm]);

  useEffect(() => {
    if (!abgleich) return;
    const imHintergrund = () => {
      if (document.visibilityState === "hidden") abgleich.nochmal();
    };
    const online = () => abgleich.nochmal();
    document.addEventListener("visibilitychange", imHintergrund);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", imHintergrund);
      window.removeEventListener("online", online);
    };
  }, [abgleich]);

  useEffect(() => {
    if (zustand?.stand !== "fehler") return;
    const uhr = setTimeout(() => abgleich?.nochmal(), NEUER_VERSUCH);
    return () => clearTimeout(uhr);
  }, [abgleich, zustand]);

  const stelleWiederHer = useCallback<DriveZugang["stelleWiederHer"]>(
    async (sicherung) => {
      const alt = await ladeSicherung(sicherung.id);
      await sichere(await ordner(), baum);
      ersetze("Sicherung wiederhergestellt", alt);
    },
    [baum, ersetze],
  );

  const drive = useMemo<DriveZugang | undefined>(
    () =>
      abgleich &&
      zustand && {
        ...zustand,
        verbinde: () => void abgleich.verbinde(keinFormularOffen),
        trenne: () => void abgleich.trenne(),
        sicherungen: async () => sicherungen(await ordner()),
        sichereJetzt: async () => sichere(await ordner(), baum),
        stelleWiederHer,
      },
    [abgleich, zustand, baum, stelleWiederHer],
  );
  return { bereit, drive };
}
