import { useEffect, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { liesPruefliste, neueAdresse } from "@/lib/umzug";
import { pruefliste } from "@/speicher/browser";
import { useStand } from "@/stand/kontext";

/** Leitet zur neuen Adresse weiter. Der Link ist für Browser, die das nicht von selbst tun. */
export function Weiterleitung({ hash }: { hash: string }) {
  const ziel = neueAdresse(hash);
  useEffect(() => window.location.replace(ziel), [ziel]);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 text-lg sm:px-8">
      <h1 className="mb-3 text-3xl font-semibold">Der Stammbaum ist umgezogen</h1>
      <p>Du wirst zur neuen Adresse gebracht. <a href={ziel} className="font-medium text-primary underline underline-offset-4">Jetzt öffnen</a></p>
    </main>
  );
}

/** An der neuen Adresse: übernimmt die mitgebrachte Prüfliste, wenn es hier noch keine gibt. */
export function Einzug({ liste }: { liste: string }) {
  const navigiere = useNavigate();
  useEffect(() => {
    void (async () => {
      try {
        if (!(await pruefliste.lade()).length) await pruefliste.speichere(liesPruefliste(liste));
      } catch {
        // Nur eine Arbeitshilfe; der Stammbaum selbst kommt aus Google Drive.
      }
      void navigiere("/", { replace: true });
    })();
  }, [liste, navigiere]);
  return <p role="status" className="p-8 text-muted-foreground">Wird geladen …</p>;
}

/** An der alten Adresse, solange hier noch etwas liegt, das nicht in Google Drive ist. */
export function Umzugsleiste() {
  const { drive, fotos, speicherstand } = useStand();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const fertig = drive?.stand === "gespeichert" && speicherstand === "gespeichert" && !offeneFotos;
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <aside aria-label="Umzug" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-primary bg-accent px-4 py-3 text-lg print:hidden">
      <p className="min-w-[min(15rem,100%)] flex-1">
        <strong>Der Stammbaum zieht um.</strong>{" "}
        {fertig ? "Alles ist in Google Drive gespeichert." : "In diesem Browser liegt noch etwas, das nicht in Google Drive ist. Bitte speichere es zuerst, dann geht es weiter."}
      </p>
      {/* Neu laden statt weiterleiten: Dabei wird noch einmal geprüft, ob wirklich alles gespeichert ist. */}
      {fertig ? <Button onClick={() => window.location.reload()}>Zur neuen Adresse</Button>
        : verbunden ? <p role="status">Wird gespeichert …</p>
        : drive && drive.stand !== "konflikt" && <Button onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>In Google Drive speichern</Button>}
    </aside>
  );
}
