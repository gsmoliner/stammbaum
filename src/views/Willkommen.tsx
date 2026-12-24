import { Cloud, Eye, FileInput, Plus } from "lucide-react";
import { useState } from "react";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { Button } from "@/components/ui/button";
import type { Hinweis } from "@/gedcom/import";
import { leererStammbaum } from "@/model/leer";
import type { Stammbaum } from "@/model/typen";
import { Einlesen } from "@/views/Einlesen";

interface Props {
  onBeginn: (baum: Stammbaum, hinweise: Hinweis[]) => void;
  onBeispiel: () => void;
  onAnmelden: () => void;
  /** Gerade wird angemeldet oder geladen. */
  wartet: boolean;
  /** Angemeldetes Konto, in dessen Google Drive noch kein Stammbaum liegt. */
  email?: string;
  fehler?: string;
}

/** Erste Seite, solange es noch keinen eigenen Stammbaum gibt. */
export function Willkommen({ onBeginn, onBeispiel, onAnmelden, wartet, email, fehler }: Props) {
  const [einlesen, setzeEinlesen] = useState(false);
  const meldung = fehler && <p role="alert" className="mx-auto max-w-3xl p-4 font-medium text-destructive">{fehler}</p>;
  if (einlesen) {
    return <main>{meldung}<Einlesen onFertig={onBeginn} onAbbrechen={() => setzeEinlesen(false)} /></main>;
  }
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-8 lg:py-20">
      <h1 className="text-4xl font-semibold sm:text-5xl">Willkommen</h1>
      <p className="mt-3 text-lg">{email ? "Womit soll euer Stammbaum beginnen?" : "Hier entsteht euer Stammbaum. Wie möchtest du beginnen?"}</p>
      {email && (
        <p role="status" className="mt-3">
          Du bist als {email} angemeldet. In diesem Google Drive liegt noch kein Stammbaum.
        </p>
      )}
      {meldung}
      <div className="mt-8 grid gap-3">
        {!email && (
          <Button size="lg" onClick={onAnmelden} disabled={wartet}>
            <Cloud aria-hidden="true" />
            {wartet ? "Bitte warten …" : "Mit Google anmelden"}
          </Button>
        )}
        <Button size="lg" variant={email ? "default" : "outline"} className={email ? undefined : "border-input bg-card"} onClick={() => setzeEinlesen(true)}>
          <FileInput aria-hidden="true" />
          Aus WinAhnen einlesen
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="border-input bg-card"
          onClick={() => onBeginn(leererStammbaum("Unser Stammbaum", new Date().toISOString()), [])}
        >
          <Plus aria-hidden="true" />
          Leer beginnen
        </Button>
        <Button size="lg" variant="outline" className="border-input bg-card" onClick={onBeispiel}>
          <Eye aria-hidden="true" />
          Beispiel ansehen
        </Button>
      </div>
      <p className="mt-8 text-muted-foreground">
        {email
          ? "Gespeichert wird in deinem Google Drive, im Ordner „Stammbaum“."
          : "Gibt es den Stammbaum schon, melde dich an. Ohne Anmeldung wird nur in diesem Browser gespeichert."}
      </p>
      {!email && (
        <section aria-labelledby="ueber" className="mt-8 border-t pt-6">
          <h2 id="ueber" className="text-2xl font-semibold">Was ist das?</h2>
          <p className="mt-2">Mit der App „Stammbaum“ hält eine Familie Personen, Geschichten und Fotos fest, sieht sie als Baum, Zeitleiste und Karte und teilt sie mit Verwandten.</p>
          <p className="mt-2">Mit Google meldest du dich an, damit alles in deinem eigenen Google Drive liegt. Die App sieht dort nur Dateien, die sie selbst angelegt hat oder die du ihr auswählst.</p>
          <DatenschutzLink className="mt-1" />
        </section>
      )}
    </main>
  );
}
