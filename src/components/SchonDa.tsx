import { PersonenAngaben } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { kurzName } from "@/model/abfragen";
import type { Person } from "@/model/typen";

interface Props {
  personen: Person[];
  /** Nur wer hier passt, lässt sich gleich nehmen. */
  waehlbar: readonly Person[];
  onWahl: (person: Person) => void;
  sonst: string;
  /** Etwa „Partnerin von Peter“: naheliegend statt vielleicht doppelt. */
  titel?: string;
}

/** Hinweis beim Eintippen, wenn jemand vielleicht schon eingetragen ist. Hält das Hinzufügen nicht auf. */
export function SchonDa({ personen, waehlbar, onWahl, sonst, titel }: Props) {
  if (!personen.length) return null;
  return (
    <section aria-label={titel ?? "Schon im Stammbaum?"} className={cn("rounded-lg border-2 px-3 py-2", titel ? "border-primary/50 bg-accent/50" : "border-warten-rand bg-warten/50")}>
      <p className="font-semibold">{titel ?? "Schon im Stammbaum?"}</p>
      <ul>
        {personen.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
            <div className="min-w-[min(10rem,100%)] flex-1"><PersonenAngaben person={p} /></div>
            {waehlbar.some((a) => a.id === p.id) && <Button type="button" variant="outline" className="border-input bg-card" data-knopf="Diese Person nehmen" aria-label={`Diese nehmen: ${kurzName(p)}`} onClick={() => onWahl(p)}>Diese nehmen</Button>}
          </li>
        ))}
      </ul>
      <p className="leading-snug">{sonst}</p>
    </section>
  );
}
