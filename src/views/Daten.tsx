import { Download, Eye, FileInput } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { ladeAlsDatei } from "@/lib/ausgabe";
import { useStand } from "@/stand/kontext";

export function Daten() {
  const { baum, beispiel, wechsle, speicherstand } = useStand();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8 lg:py-14">
      <h1 className="text-4xl font-semibold">Daten</h1>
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
            <Button variant="outline" onClick={wechsle} disabled={speicherstand !== "gespeichert"}>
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
