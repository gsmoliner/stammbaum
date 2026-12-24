import { ArchiveRestore, Download, Eye, FileInput, History, ImagePlus, UserPlus } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { Link } from "react-router";
import { AllesHerunterladen } from "@/components/AllesHerunterladen";
import { AufDiesemGeraet } from "@/components/AufDiesemGeraet";
import { NutzungSchalter } from "@/components/Nutzung";
import { OhneInternet } from "@/components/OhneInternet";
import { Papierkorb } from "@/components/Papierkorb";
import { Sicherungen } from "@/components/Sicherungen";
import { Speicherampel } from "@/components/Speicherampel";
import { TitelAendern } from "@/components/TitelAendern";
import { Button } from "@/components/ui/button";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { ladeAlsDatei } from "@/lib/ausgabe";
import { ohneVertrauliches } from "@/model/verborgen";
import { offlineMoeglich } from "@/lib/offline";
import { useStand } from "@/stand/kontext";

export function Daten() {
  const { baum, beispiel, wechsle, speicherstand, drive, fotos } = useStand();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const verbunden = !!drive && ["gespeichert", "speichert", "fehler"].includes(drive.stand);
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8 lg:py-14 kompakt:py-5">
      <h1 className="text-4xl font-semibold">Daten</h1>
      <Speicherampel className="lg:hidden" />
      <Abschnitt titel="Titel" text="Steht über dem Stammbaum, im Familien-Link und im Familienbuch.">
        <TitelAendern />
      </Abschnitt>
      {drive && (
        <Abschnitt
          titel="Google Drive"
          text={
            drive.email
              ? drive.geteiltVon
                ? `Verbunden mit ${drive.email}. Der Stammbaum liegt im Google Drive von ${drive.geteiltVon}.`
                : `Verbunden mit ${drive.email}. Der Stammbaum liegt dort im Ordner „Stammbaum“.`
              : "Speichert den Stammbaum in deinem Google Drive. So ist er auch auf anderen Geräten da."
          }
        >
          <div className="flex flex-wrap gap-3">
            {!verbunden && (
              <Button onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>
                {drive.email ? "Wieder verbinden" : "Mit Google verbinden"}
              </Button>
            )}
            {drive.email && !drive.geteiltVon && <Button variant="outline" onClick={drive.trenne}>Verbindung trennen</Button>}
          </div>
        </Abschnitt>
      )}
      {drive && !drive.geteiltVon && (
        <Abschnitt titel="Gemeinsam bearbeiten" text="Lade jemanden ein, der diesen Stammbaum mit dem eigenen Google-Konto mitbearbeitet.">
          <Button asChild variant="outline">
            <Link to="/bearbeiter">
              <UserPlus aria-hidden="true" />
              Bearbeiter einladen
            </Link>
          </Button>
        </Abschnitt>
      )}
      {drive && verbunden && !drive.geteiltVon && (
        <Abschnitt titel="Sicherungen" text="Einmal pro Woche sichert die App von selbst, sobald du mit Google verbunden bist. Die letzten 12 Sicherungen bleiben erhalten.">
          <Sicherungen drive={drive} />
        </Abschnitt>
      )}
      {!beispiel && offlineMoeglich() && (
        <Abschnitt titel="Ohne Internet" text="Öffnet den Stammbaum samt Fotos auch unterwegs. Was du änderst, geht nach Google Drive, sobald du wieder verbunden bist. Schalte es nur auf deinen eigenen Geräten ein.">
          <OhneInternet />
        </Abschnitt>
      )}
      {drive && (
        <Abschnitt titel="Auf diesem Gerät" text="Damit die App schnell öffnet und nichts verloren geht, liegt der Stammbaum auch in diesem Browser.">
          <AufDiesemGeraet />
        </Abschnitt>
      )}
      {drive && !drive.geteiltVon && (
        <Abschnitt titel="Bedienung aufzeichnen" text="Hilft, die App einfacher zu machen: welche Seiten und Knöpfe du benutzt, wie lange, was du abbrichst und wo Fehler kommen, dazu Art und Größe des Geräts. Nie dabei sind Namen, Suchwörter, Texte und Fotos. Sehen kann es nur, wer die App betreut, und nach 30 Tagen ist es gelöscht.">
          <NutzungSchalter />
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
      <Abschnitt titel="Sicherung auf diesem Gerät" text="Lädt alle Personen, Notizen, Fotos und Dokumente in einer einzigen Datei herunter. Sie gehört dir, auch ohne Google.">
        <AllesHerunterladen />
        {!beispiel && !drive?.geteiltVon && (
          <Button asChild variant="outline" className="mt-3">
            <Link to="/zurueckspielen">
              <ArchiveRestore aria-hidden="true" />
              Sicherung zurückspielen
            </Link>
          </Button>
        )}
      </Abschnitt>
      <Abschnitt titel="Für andere Ahnenprogramme" text="Speichert alle Personen und Notizen in einer Datei, die auch andere Ahnenprogramme lesen. Fotos und vertrauliche Notizen sind nicht enthalten, Personen, die Gäste nicht sehen, schon.">
        <Button variant="outline" onClick={() => ladeAlsDatei(ohneVertrauliches(baum))}>
          <Download aria-hidden="true" />
          Datei herunterladen
        </Button>
      </Abschnitt>
      {!beispiel && (
        <>
          {!drive?.geteiltVon && <Abschnitt titel="Aus WinAhnen einlesen" text="Ersetzt diesen Stammbaum durch den Inhalt einer Datei. Vorher siehst du eine Vorschau.">
            <Button asChild variant="outline">
              <Link to="/einlesen">
                <FileInput aria-hidden="true" />
                Datei einlesen
              </Link>
            </Button>
          </Abschnitt>}
          <Abschnitt titel="Beispiel" text="Eine erfundene Familie zum Ausprobieren. Dein Stammbaum bleibt dabei unverändert.">
            {/* Beim Wechsel wird dieser Stand geschlossen; Ungespeichertes ginge verloren. */}
            <Button variant="outline" onClick={wechsle} disabled={speicherstand !== "gespeichert" || drive?.stand === "speichert"}>
              <Eye aria-hidden="true" />
              Beispiel ansehen
            </Button>
          </Abschnitt>
        </>
      )}
      <DatenschutzLink />
    </div>
  );
}

function Abschnitt({ titel, text, children }: { titel: string; text: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="text-2xl font-semibold">{titel}</h2>
      <p className="mt-2 mb-4">{text}</p>
      {children}
    </section>
  );
}
