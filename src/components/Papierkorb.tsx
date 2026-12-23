import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { eintragName, offenerPapierkorb, stelleWiederHer, tageUebrig } from "@/model/papierkorb";
import { useStand } from "@/stand/kontext";

export function Papierkorb() {
  const { baum, aendere, urheber } = useStand();
  const jetzt = urheber().zeit;
  const eintraege = offenerPapierkorb(baum, jetzt);
  if (!eintraege.length) return <p className="text-muted-foreground">Der Papierkorb ist leer.</p>;
  return (
    <ul className="grid divide-y">
      {eintraege.map((e) => {
        const name = eintragName(baum, e);
        const tage = tageUebrig(e, jetzt);
        return (
          <li key={e.geloescht + name} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-serif text-lg leading-snug font-semibold">{name}</p>
              <p className="leading-snug text-muted-foreground">
                gelöscht am {new Date(e.geloescht).toLocaleDateString("de-AT", { day: "numeric", month: "long" })} · noch{" "}
                {tage === 1 ? "1 Tag" : `${tage} Tage`}
              </p>
            </div>
            <Button
              variant="outline"
              aria-label={`${name} wiederherstellen`}
              onClick={() => aendere(`${name} wiederhergestellt`, (stand, wer) => stelleWiederHer(stand, e, wer))}
            >
              <Undo2 aria-hidden="true" />
              Wiederherstellen
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
