import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";

interface Props {
  personen: Person[];
  /** Nur wer hier passt, lässt sich gleich nehmen. */
  waehlbar: readonly Person[];
  onWahl: (person: Person) => void;
  sonst: string;
}

/** Hinweis beim Eintippen, wenn jemand vielleicht schon eingetragen ist. Hält das Hinzufügen nicht auf. */
export function SchonDa({ personen, waehlbar, onWahl, sonst }: Props) {
  if (!personen.length) return null;
  return (
    <section aria-label="Schon im Stammbaum?" className="rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">
      <p className="font-semibold">Schon im Stammbaum?</p>
      <ul>
        {personen.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
            <div className="min-w-40 flex-1"><PersonenAngaben person={p} /></div>
            {waehlbar.some((a) => a.id === p.id) && <Button type="button" variant="outline" className="border-input bg-card" data-knopf="Diese Person nehmen" aria-label={`Diese nehmen: ${kurzName(p)}`} onClick={() => onWahl(p)}>Diese nehmen</Button>}
          </li>
        ))}
      </ul>
      <p className="leading-snug">{sonst}</p>
    </section>
  );
}
