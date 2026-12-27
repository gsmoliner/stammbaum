import { SearchCheck } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { schalteMitVerwandten, useMitVerwandten } from "@/lib/geraeteschalter";
import { cn } from "@/lib/utils";
import { familysearchLink, mitgesuchte } from "@/model/familysearch";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const HINWEIS = "Neues Fenster. Alle Treffer siehst du dort nur mit kostenlosem Konto.";

function useSuche(person: Person) {
  const { baum } = useStand();
  const mitVerwandten = useMitVerwandten();
  const mit = mitgesuchte(baum, person);
  return { mit, mitVerwandten, link: familysearchLink(person, mitVerwandten ? mit : {}) };
}

/** Vorausgefüllte Suche in einem neuen Fenster. Nur für Verstorbene, das prüft Personenaktionen.tsx. */
export function FamilysearchSuche({ person }: { person: Person }) {
  const { link } = useSuche(person);
  const id = useId();
  if (!link) return null;
  return (
    <div className="mb-2">
      <Button asChild variant="ghost" className="-ml-2 px-2 text-primary">
        <a href={link} target="_blank" rel="noreferrer" aria-describedby={id}><SearchCheck aria-hidden="true" />Bei FamilySearch suchen</a>
      </Button>
      <Verwandtenwahl person={person} className="pl-7" />
      <p id={id} className="pl-7 leading-snug text-muted-foreground">{HINWEIS}</p>
    </div>
  );
}

/** Dasselbe als einzelner Knopf für die Zeile am PC; der Hinweis erscheint beim Darüberfahren. */
export function FamilysearchKnopf({ person }: { person: Person }) {
  const { link } = useSuche(person);
  if (!link) return null;
  return (
    <Button asChild variant="ghost" className="px-2 text-primary has-[>svg]:px-2 xl:px-3 xl:has-[>svg]:px-3">
      <a href={link} target="_blank" rel="noreferrer" title={HINWEIS}><SearchCheck aria-hidden="true" />FamilySearch</a>
    </Button>
  );
}

/** `lang`: in „Mehr“, wo sonst nicht klar wäre, um welche Suche es geht. */
export function Verwandtenwahl({ person, lang, className }: { person: Person; lang?: boolean; className?: string }) {
  const { mit, mitVerwandten, link } = useSuche(person);
  const eltern = !!(mit.vater ?? mit.mutter);
  if (!link || (!eltern && !mit.partner)) return null;
  const [kurzer, langer] = !mit.partner
    ? ["Eltern mitsuchen", "Eltern bei FamilySearch mitsuchen"]
    : eltern
      ? ["Eltern und Ehepartner mitsuchen", "Eltern und Ehepartner bei FamilySearch mitsuchen"]
      : ["Ehepartner mitsuchen", "Ehepartner bei FamilySearch mitsuchen"];
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center gap-3 leading-snug", className)}>
      <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={mitVerwandten} onChange={schalteMitVerwandten} />
      {lang ? langer : kurzer}
    </label>
  );
}
