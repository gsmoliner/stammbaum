import { House } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { vulgoUebernahmen } from "@/model/vulgo";
import { useStand } from "@/stand/kontext";

const GESEHEN = "vulgo-gesehen";

const lies = () => {
  try {
    return localStorage.getItem(GESEHEN);
  } catch {
    return null;
  }
};

/** Einmal auf der Startseite: Die App hat etwas an den Namen geändert, das soll niemand zufällig entdecken. */
export function VulgoHinweis() {
  const { baum } = useStand();
  const [gesehen, setzeGesehen] = useState(lies);
  const { zeit, liste } = vulgoUebernahmen(baum);
  if (!liste.length || gesehen === zeit) return null;
  const merke = () => {
    setzeGesehen(zeit);
    try {
      localStorage.setItem(GESEHEN, zeit);
    } catch {
      // Dann erscheint der Hinweis eben noch einmal.
    }
  };
  return (
    <section aria-label="Neu: Vulgonamen" className="mt-6 rounded-xl border bg-card p-4 text-lg">
      <p className="flex items-start gap-3">
        <House aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
        {liste.length === 1 ? "Bei einer Person" : `Bei ${liste.length} Personen`} stand der Vulgoname im Nachnamen. Er hat jetzt ein eigenes Feld.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild><Link to="/vulgonamen" onClick={merke}>Liste ansehen</Link></Button>
        <Button variant="outline" onClick={merke}>Verstanden</Button>
      </div>
    </section>
  );
}
