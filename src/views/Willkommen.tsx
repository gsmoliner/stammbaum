import { Eye, FileInput, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Hinweis } from "@/gedcom/import";
import { leererStammbaum } from "@/model/leer";
import type { Stammbaum } from "@/model/typen";
import { Einlesen } from "@/views/Einlesen";

interface Props {
  onBeginn: (baum: Stammbaum, hinweise: Hinweis[]) => void;
  onBeispiel: () => void;
  fehler?: string;
}

/** Erste Seite, solange es noch keinen eigenen Stammbaum gibt. */
export function Willkommen({ onBeginn, onBeispiel, fehler }: Props) {
  const [einlesen, setzeEinlesen] = useState(false);
  const meldung = fehler && <p role="alert" className="mx-auto max-w-3xl p-4 font-medium text-destructive">{fehler}</p>;
  if (einlesen) {
    return <main>{meldung}<Einlesen onFertig={onBeginn} onAbbrechen={() => setzeEinlesen(false)} /></main>;
  }
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-8 lg:py-20">
      <h1 className="text-4xl font-semibold sm:text-5xl">Willkommen</h1>
      <p className="mt-3 text-lg">Hier entsteht euer Stammbaum. Wie möchtest du beginnen?</p>
      {meldung}
      <div className="mt-8 grid gap-3">
        <Button size="lg" onClick={() => setzeEinlesen(true)}>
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
        Der Stammbaum wird vorerst nur in diesem Browser gespeichert, noch nicht in Google Drive.
      </p>
    </main>
  );
}
