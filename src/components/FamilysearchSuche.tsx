import { SearchCheck } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { schalteMitVerwandten, useMitVerwandten } from "@/lib/geraeteschalter";
import { familysearchLink, mitgesuchte } from "@/model/familysearch";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Vorausgefüllte Suche in einem neuen Fenster. Nur für Verstorbene, das prüft die Personenkarte. */
export function FamilysearchSuche({ person }: { person: Person }) {
  const { baum } = useStand();
  const mitVerwandten = useMitVerwandten();
  const id = useId();
  const mit = mitgesuchte(baum, person);
  const link = familysearchLink(person, mitVerwandten ? mit : {});
  if (!link) return null;
  const eltern = !!(mit.vater ?? mit.mutter);
  return (
    <div className="mb-2">
      <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
        <a href={link} target="_blank" rel="noreferrer" aria-describedby={id}><SearchCheck aria-hidden="true" />Bei FamilySearch suchen</a>
      </Button>
      {(eltern || mit.partner) && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 pl-7 leading-snug">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={mitVerwandten} onChange={schalteMitVerwandten} />
          {!mit.partner ? "Eltern mitsuchen" : eltern ? "Eltern und Ehepartner mitsuchen" : "Ehepartner mitsuchen"}
        </label>
      )}
      <p id={id} className="pl-7 leading-snug text-muted-foreground">Neues Fenster. Alle Treffer siehst du dort nur mit kostenlosem Konto.</p>
    </div>
  );
}
