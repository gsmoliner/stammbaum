import { HardDriveDownload } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { faellig, liesErinnerung, merkeErinnerung, spaeter } from "@/lib/erinnerung";

/** Einmal im Monat auf der Startseite: Zeit für eine Sicherung auf dem eigenen Gerät. */
export function Sicherungserinnerung() {
  const [stand, setzeStand] = useState(liesErinnerung);
  const tage = faellig(stand);
  if (tage === undefined) return null;
  const setze = (neu: typeof stand) => {
    merkeErinnerung(neu);
    setzeStand(neu);
  };
  return (
    <section aria-label="Erinnerung" className="mt-6 rounded-xl border-2 border-warten-rand bg-warten p-4 text-lg">
      <p className="flex items-start gap-3">
        <HardDriveDownload aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
        {stand.zuletzt
          ? `Deine letzte Sicherung auf diesem Gerät ist ${tage} Tage her.`
          : "Auf diesem Gerät gibt es noch keine Sicherung. Einmal im Monat ist eine gute Gewohnheit."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild><Link to="/einstellungen?bei=geraet">Zur Sicherung</Link></Button>
        <Button variant="outline" onClick={() => setze(spaeter(stand))}>In einer Woche</Button>
        <Button variant="outline" onClick={() => setze({ ...stand, aus: true })}>Hier nicht mehr erinnern</Button>
      </div>
    </section>
  );
}
