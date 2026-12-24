import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Sicherung } from "@/drive/sicherung";
import type { DriveZugang } from "@/stand/kontext";

const zeige = (zeit: string) =>
  new Intl.DateTimeFormat("de-AT", { dateStyle: "long", timeStyle: "short" }).format(new Date(zeit));

/** Liste der Sicherungen in Google Drive. Nur einbinden, solange eine Verbindung besteht. */
export function Sicherungen({ drive }: { drive: DriveZugang }) {
  const { sicherungen, sichereJetzt, stelleWiederHer } = drive;
  const [liste, setzeListe] = useState<Sicherung[]>();
  const [arbeitet, setzeArbeitet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [wahl, setzeWahl] = useState<Sicherung>();

  useEffect(() => {
    sicherungen().then(setzeListe, () => setzeFehler("Die Sicherungen lassen sich gerade nicht anzeigen."));
    // Nur einmal beim Öffnen: `sicherungen` entsteht bei jeder Änderung neu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fuehreAus = async (arbeit: () => Promise<void>, text: string) => {
    setzeArbeitet(true);
    setzeFehler("");
    try {
      await arbeit();
      setzeListe(await sicherungen());
    } catch {
      setzeFehler(text);
    }
    setzeArbeitet(false);
  };

  return (
    <>
      <Button
        disabled={arbeitet}
        onClick={() => void fuehreAus(sichereJetzt, "Das Sichern hat nicht geklappt. Bitte versuche es noch einmal.")}
      >
        {arbeitet ? "Bitte warten …" : "Jetzt sichern"}
      </Button>
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}
      {liste?.length === 0 && <p className="mt-4 text-muted-foreground">Es gibt noch keine Sicherung.</p>}
      {!!liste?.length && (
        <ul className="mt-4 divide-y border-t">
          {liste.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
              <span>
                {zeige(s.zeit)}
                {s.woher && <span className="block text-muted-foreground">{s.woher === "hier" ? "Nicht gewählte Fassung von einem Gerät" : "Nicht gewählte Fassung aus Google Drive"}</span>}
              </span>
              <Button variant="outline" disabled={arbeitet} onClick={() => setzeWahl(s)} aria-label={`Sicherung vom ${zeige(s.zeit)} wiederherstellen`}>
                Wiederherstellen
              </Button>
            </li>
          ))}
        </ul>
      )}
      <AlertDialog open={!!wahl} onOpenChange={(offen) => !offen && setzeWahl(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sicherung wiederherstellen?</AlertDialogTitle>
            <AlertDialogDescription>
              Der Stammbaum wird auf den Stand vom {wahl && zeige(wahl.zeit)} zurückgesetzt. Der jetzige Stand wird vorher
              gesichert.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                wahl &&
                void fuehreAus(() => stelleWiederHer(wahl), "Das Wiederherstellen hat nicht geklappt. Es wurde nichts verändert.")
              }
            >
              Wiederherstellen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
