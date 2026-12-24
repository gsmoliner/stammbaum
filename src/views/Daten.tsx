import { Download, Eye, FileInput, History, ImagePlus } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { Link } from "react-router";
import { Papierkorb } from "@/components/Papierkorb";
import { Sicherungen } from "@/components/Sicherungen";
import { Button } from "@/components/ui/button";
import { ladeAlsDatei } from "@/lib/ausgabe";
import { useStand } from "@/stand/kontext";

export function Daten() {
  const { baum, beispiel, wechsle, speicherstand, drive, fotos } = useStand();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const verbunden = !!drive && ["gespeichert", "speichert", "fehler"].includes(drive.stand);
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8 lg:py-14">
      <h1 className="text-4xl font-semibold">Daten</h1>
      {drive && (
        <Abschnitt
          titel="Google Drive"
          text={
            drive.email
              ? `Verbunden mit ${drive.email}. Der Stammbaum liegt dort im Ordner „Stammbaum“.`
              : "Speichert den Stammbaum in deinem Google Drive. So ist er auch auf anderen Geräten da."
          }
        >
          <div className="flex flex-wrap gap-3">
            {!verbunden && (
              <Button onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>
                {drive.email ? "Wieder verbinden" : "Mit Google verbinden"}
              </Button>
            )}
            {drive.email && <Button variant="outline" onClick={drive.trenne}>Verbindung trennen</Button>}
          </div>
          {drive.fehler && <p role="alert" className="mt-3 font-medium text-destructive">{drive.fehler}</p>}
        </Abschnitt>
      )}
      {drive && verbunden && (
        <Abschnitt titel="Sicherungen" text="Einmal pro Woche sichert die App von selbst, sobald du mit Google verbunden bist. Die letzten 12 Sicherungen bleiben erhalten.">
          <Sicherungen drive={drive} />
        </Abschnitt>
      )}
      <Abschnitt titel="Fotos" text="Mehrere Fotos auf einmal hinzufügen. Die App schlägt vor, zu wem sie gehören, und du bestätigst.">
        <Button asChild>
          <Link to="/fotos">
            <ImagePlus aria-hidden="true" />
            Fotos hinzufügen
          </Link>
        </Button>
        {drive && offeneFotos > 0 && (
          <p role="status" className="mt-3">
            {offeneFotos === 1 ? "1 Foto liegt" : `${offeneFotos} Fotos liegen`} noch nicht in Google Drive.
            {verbunden ? " Das Hochladen läuft im Hintergrund." : " Verbinde dich mit Google, dann werden sie hochgeladen."}
          </p>
        )}
      </Abschnitt>
      <Abschnitt titel="Änderungsverlauf" text="Was wann geändert wurde. Du kannst zu einem früheren Stand zurück.">
        <Button asChild variant="outline">
          <Link to="/verlauf">
            <History aria-hidden="true" />
            Verlauf ansehen
          </Link>
        </Button>
      </Abschnitt>
      <Abschnitt titel="Papierkorb" text="Gelöschtes bleibt 30 Tage hier und lässt sich zurückholen.">
        <Papierkorb />
      </Abschnitt>
      <Abschnitt titel="Als Datei sichern" text="Speichert alle Personen und Notizen in einer Datei, die auch andere Ahnenprogramme lesen. Fotos sind nicht enthalten.">
        <Button onClick={() => ladeAlsDatei(baum)}>
          <Download aria-hidden="true" />
          Datei herunterladen
        </Button>
      </Abschnitt>
      {!beispiel && (
        <>
          <Abschnitt titel="Aus WinAhnen einlesen" text="Ersetzt diesen Stammbaum durch den Inhalt einer Datei. Vorher siehst du eine Vorschau.">
            <Button asChild variant="outline">
              <Link to="/einlesen">
                <FileInput aria-hidden="true" />
                Datei einlesen
              </Link>
            </Button>
          </Abschnitt>
          <Abschnitt titel="Beispiel" text="Eine erfundene Familie zum Ausprobieren. Dein Stammbaum bleibt dabei unverändert.">
            {/* Beim Wechsel wird dieser Stand geschlossen; Ungespeichertes ginge verloren. */}
            <Button variant="outline" onClick={wechsle} disabled={speicherstand !== "gespeichert" || drive?.stand === "speichert"}>
              <Eye aria-hidden="true" />
              Beispiel ansehen
            </Button>
          </Abschnitt>
        </>
      )}
    </div>
  );
}

function Abschnitt({ titel, text, children }: { titel: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <h2 className="text-2xl font-semibold">{titel}</h2>
      <p className="mt-2 mb-4">{text}</p>
      {children}
    </section>
  );
}
