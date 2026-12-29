import { RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ladeNeueFassung } from "@/lib/fassung";

/**
 * Statt der englischen Meldung des Routers, wenn eine Ansicht abstürzt oder ein Teil der App nicht lädt, etwa weil gerade
 * eine neue Version online ging; dann lädt sie von selbst neu. Ohne Stammbaum und Rahmen, denn der Fehler kann auch von dort kommen.
 */
export function Fehlerseite() {
  const [prueft, setzePrueft] = useState(true);
  useEffect(() => {
    let vorbei = false;
    void ladeNeueFassung(() => window.location.reload()).then((laedt) => !laedt && !vorbei && setzePrueft(false));
    return () => void (vorbei = true);
  }, []);
  if (prueft) return <p role="status" className="p-8 text-lg text-muted-foreground">Einen Moment …</p>;
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 text-lg sm:px-8 lg:py-20 flach:py-6">
      <h1 className="mb-3 text-3xl font-semibold sm:text-4xl">Hier ist etwas schiefgegangen</h1>
      <p>Was gespeichert ist, bleibt erhalten. Meistens hilft es, die Seite neu zu laden.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={() => window.location.reload()}><RotateCw aria-hidden="true" />Neu laden</Button>
        <Button
          size="lg"
          variant="outline"
          className="border-input bg-card"
          onClick={() => {
            // Nur die Adresse zu ändern genügt nicht: Was nicht geladen hat, versucht erst ein Neuladen noch einmal.
            window.location.hash = "#/";
            window.location.reload();
          }}
        >
          Zur Startseite
        </Button>
      </div>
    </main>
  );
}
