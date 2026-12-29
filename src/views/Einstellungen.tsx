import { ALargeSmall, ArchiveRestore, ChevronDown, Download, Eye, FileInput, History, ListChecks, UserPlus, UserRoundPen } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useNavigate, useNavigationType, useSearchParams } from "react-router";
import { Aktualisieren } from "@/components/Aktualisieren";
import { AllesHerunterladen } from "@/components/AllesHerunterladen";
import { AufDiesemGeraet } from "@/components/AufDiesemGeraet";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { NutzungSchalter } from "@/components/Nutzung";
import { OhneInternet } from "@/components/OhneInternet";
import { Papierkorb } from "@/components/Papierkorb";
import { Sicherungen } from "@/components/Sicherungen";
import { Speicherampel } from "@/components/Speicherampel";
import { StammpersonDialog } from "@/components/StammpersonDialog";
import { TitelAendern } from "@/components/TitelAendern";
import { Button } from "@/components/ui/button";
import { ladeAlsDatei } from "@/lib/ausgabe";
import { beginneAnfangshilfe } from "@/lib/ersteschritte";
import { offlineMoeglich } from "@/lib/offline";
import { cn } from "@/lib/utils";
import { vollerName } from "@/model/abfragen";
import { startpersonId } from "@/model/uebersicht";
import { ohneVertrauliches } from "@/model/verborgen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

/** Alles, was man selten braucht, auf einer Seite in vier Gruppen. */
export function Einstellungen() {
  const { baum, beispiel, wechsle, speicherstand, drive, fotos } = useStand();
  const navigiere = useNavigate();
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const verbunden = !!drive && ["gespeichert", "speichert", "fehler"].includes(drive.stand);
  const eigener = !drive?.geteiltVon;
  // „/einstellungen?bei=…“ springt zu einem Abschnitt. Kein „#…“: Den Teil der Adresse braucht die App für ihre Seiten.
  const bei = useSearchParams()[0].get("bei");
  const art = useNavigationType();
  useEffect(() => {
    // Beim Zurückgehen steht man schon dort, wo man war.
    if (!bei || art === "POP") return;
    // Die Sicherungen in Google Drive fehlen ohne Verbindung; dann hilft das Verbinden weiter, im Beispiel nur die Datei.
    const ziel = [bei, "drive", "geraet"].map((a) => document.getElementById(`bei-${a}`)).find((e) => !!e);
    ziel?.scrollIntoView();
    ziel?.focus({ preventScroll: true });
  }, [bei, art]);
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-8 px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:gap-6 kompakt:py-5">
      <h1 className="text-4xl font-semibold">Einstellungen</h1>
      <Speicherampel className="lg:hidden" />

      <Gruppe titel="Aussehen">
        <Abschnitt titel="Titel" text="Steht über dem Stammbaum, im Familien-Link und im Familienbuch.">
          <TitelAendern />
        </Abschnitt>
        <Beginn />
        <Abschnitt titel="Größe und Farben" text="Schrift größer oder kleiner, hell oder dunkel. Gilt nur auf diesem Gerät." daneben>
          <Button asChild variant="outline">
            <Link to="/anzeige"><ALargeSmall aria-hidden="true" />Anzeige ändern</Link>
          </Button>
        </Abschnitt>
      </Gruppe>

      <Gruppe titel="Speichern und Sichern">
        {drive && (
          <Abschnitt
            anker="drive"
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
              {drive.email && eigener && <Button variant="outline" onClick={drive.trenne}>Verbindung trennen</Button>}
            </div>
            {offeneFotos > 0 && (
              <p role="status" className="mt-3">
                {offeneFotos === 1 ? "1 Foto liegt" : `${offeneFotos} Fotos liegen`} noch nicht in Google Drive.
                {verbunden ? " Das Hochladen läuft im Hintergrund." : " Verbinde dich mit Google, dann werden sie hochgeladen."}
              </p>
            )}
          </Abschnitt>
        )}
        {drive && eigener && (
          <Abschnitt titel="Gemeinsam bearbeiten" text="Lade jemanden ein, der diesen Stammbaum mit dem eigenen Google-Konto mitbearbeitet." daneben>
            <Button asChild variant="outline">
              <Link to="/bearbeiter"><UserPlus aria-hidden="true" />Bearbeiter einladen</Link>
            </Button>
          </Abschnitt>
        )}
        <Abschnitt titel="Änderungsverlauf" text="Was wann geändert wurde. Du kannst zu einem früheren Stand zurück." daneben>
          <Button asChild variant="outline">
            <Link to="/verlauf"><History aria-hidden="true" />Verlauf ansehen</Link>
          </Button>
        </Abschnitt>
        <Abschnitt titel="Papierkorb" text="Gelöschtes bleibt 30 Tage hier und lässt sich zurückholen.">
          <Papierkorb />
        </Abschnitt>
        {drive && verbunden && eigener && (
          <Abschnitt anker="sicherungen" titel="Sicherungen" text="Einmal pro Woche sichert die App von selbst, sobald du mit Google verbunden bist. Die letzten 12 Sicherungen bleiben erhalten.">
            <Sicherungen drive={drive} />
          </Abschnitt>
        )}
        <Abschnitt anker="geraet" titel="Sicherung auf diesem Gerät" text="Lädt alle Personen, Notizen, Fotos und Dokumente in einer einzigen Datei herunter. Sie gehört dir, auch ohne Google.">
          <AllesHerunterladen />
          {!beispiel && eigener && (
            <Button asChild variant="outline" className="mt-3">
              <Link to="/zurueckspielen"><ArchiveRestore aria-hidden="true" />Sicherung zurückspielen</Link>
            </Button>
          )}
        </Abschnitt>
      </Gruppe>

      <Gruppe titel="App und Gerät">
        <Abschnitt titel="Neuester Stand" text="Holt die neueste Version der App und die letzten Änderungen. Das macht die App sonst von selbst." daneben>
          <Aktualisieren variant="outline" />
        </Abschnitt>
        {!beispiel && eigener && (
          <Abschnitt titel="Erste Schritte" text="Zeigt die Liste für den Anfang auf der Startseite und die kurzen Hinweise im Stammbaum noch einmal." daneben>
            <Button
              variant="outline"
              onClick={() => {
                beginneAnfangshilfe(baum);
                void navigiere("/");
              }}
            >
              <ListChecks aria-hidden="true" />Noch einmal zeigen
            </Button>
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
        {drive && eigener && (
          <Abschnitt titel="Bedienung aufzeichnen" text="Hilft, die App einfacher zu machen: welche Seiten und Knöpfe du benutzt, wie lange, was du abbrichst und wo Fehler kommen, dazu Art und Größe des Geräts. Nie dabei sind Namen, Suchwörter, Texte und Fotos. Sehen kann es nur, wer die App betreut, und nach 30 Tagen ist es gelöscht.">
            <NutzungSchalter />
          </Abschnitt>
        )}
      </Gruppe>

      <Gruppe titel="Selten gebraucht" zugeklappt>
        {!beispiel && eigener && (
          <Abschnitt titel="Aus WinAhnen einlesen" text="Ersetzt diesen Stammbaum durch den Inhalt einer Datei. Vorher siehst du eine Vorschau." daneben>
            <Button asChild variant="outline">
              <Link to="/einlesen"><FileInput aria-hidden="true" />Datei einlesen</Link>
            </Button>
          </Abschnitt>
        )}
        <Abschnitt titel="Für andere Ahnenprogramme" text="Speichert alle Personen und Notizen in einer Datei, die auch andere Ahnenprogramme lesen. Fotos und vertrauliche Notizen sind nicht enthalten, Personen, die Gäste nicht sehen, schon." daneben>
          <Button variant="outline" onClick={() => ladeAlsDatei(ohneVertrauliches(baum))}><Download aria-hidden="true" />Datei herunterladen</Button>
        </Abschnitt>
        {!beispiel && (
          <Abschnitt titel="Beispiel" text="Eine erfundene Familie zum Ausprobieren. Dein Stammbaum bleibt dabei unverändert." daneben>
            {/* Beim Wechsel wird dieser Stand geschlossen; Ungespeichertes ginge verloren. */}
            <Button variant="outline" onClick={wechsle} disabled={speicherstand !== "gespeichert" || drive?.stand === "speichert"}>
              <Eye aria-hidden="true" />Beispiel ansehen
            </Button>
          </Abschnitt>
        )}
      </Gruppe>
      <DatenschutzLink />
    </div>
  );
}

/** Die einzige Stelle, an der sich das ändern lässt; überall sonst zählt nur, wer ausgewählt ist. */
function Beginn() {
  const { baum } = useStand();
  const [offen, setzeOffen] = useState(false);
  const start = baum.personen[startpersonId(baum) ?? ""];
  if (!start) return null;
  return (
    <Abschnitt titel="Beginn des Stammbaums" text={`Der Stammbaum beginnt bei ${vollerName(start)}. Auch „Großmutter von …“ und Ähnliches geht von dieser Person aus.`} daneben>
      <Button variant="outline" onClick={() => setzeOffen(true)}><UserRoundPen aria-hidden="true" />Andere Person wählen</Button>
      <StammpersonDialog offen={offen} onOffen={setzeOffen} />
    </Abschnitt>
  );
}

/** `zugeklappt`: öffnet sich erst auf Klick und bleibt beim Zurückgehen offen. */
function Gruppe({ titel, zugeklappt, children }: { titel: string; zugeklappt?: boolean; children: ReactNode }) {
  const id = useId();
  const [offen, setzeOffen] = useGemerkt(`gruppe ${titel}`, !zugeklappt);
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-semibold">
        {zugeklappt ? (
          <button
            type="button"
            aria-expanded={offen}
            onClick={() => setzeOffen(!offen)}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            {titel}
            <ChevronDown aria-hidden="true" className={cn("size-6 shrink-0 transition-transform motion-reduce:transition-none", offen && "rotate-180")} />
          </button>
        ) : titel}
      </h2>
      {offen && <div className="mt-3 divide-y rounded-xl border bg-card px-5 shadow-sm kompakt:px-4">{children}</div>}
    </section>
  );
}

/** `daneben`: Ein einzelner Knopf steht am Computer rechts statt darunter. `anker`: So heißt der Abschnitt in Links hierher. */
function Abschnitt({ anker, titel, text, daneben, children }: { anker?: string; titel: string; text: string; daneben?: boolean; children: ReactNode }) {
  const gemeint = useSearchParams()[0].get("bei") === anker;
  return (
    <section
      id={anker && `bei-${anker}`}
      tabIndex={anker ? -1 : undefined}
      aria-label={anker && titel}
      // Hinterlegt, damit man nach dem Sprung gleich sieht, was gemeint war.
      className={cn("scroll-mt-[calc(var(--kopfzeile)+0.5rem)] py-5 outline-none lg:scroll-mt-18 kompakt:py-4", gemeint && "-mx-5 bg-accent px-5 kompakt:-mx-4 kompakt:px-4", daneben && "sm:flex sm:items-center sm:justify-between sm:gap-6")}
    >
      <div className={daneben ? "max-sm:mb-3" : "mb-3"}>
        <h3 className="text-xl font-semibold">{titel}</h3>
        <p className="mt-1 leading-snug text-muted-foreground">{text}</p>
      </div>
      {daneben ? <div className="shrink-0">{children}</div> : children}
    </section>
  );
}
