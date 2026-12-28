import { useEffect } from "react";
import { Link } from "react-router";
import { waehleBaumform, type Baumform } from "@/lib/baumansicht";
import { merkeBaumreiter } from "@/lib/baumreiter";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";

/** Über dem Stammbaum. Die Namen sagen, wie viel man sieht, von wenig nach viel. Die ausgewählte Person geht beim Wechseln mit. */
export function Baumumschalter({ aktiv, personId, className }: { aktiv: Baumform | "ganz"; personId: string; className?: string }) {
  const schmal = useSchmal();
  // Zwischen Baum und Familie entscheidet am PC die gewählte Form, am Handy der Reiter.
  useEffect(() => merkeBaumreiter(aktiv === "baum" && !schmal ? "familie" : aktiv), [aktiv, schmal]);
  const person = `/baum/${personId}`;
  const ziele: { ansicht: Baumform | "ganz"; name: string; ziel: string }[] = [
    { ansicht: "familie", name: "Familie", ziel: person },
    { ansicht: "baum", name: "Verwandte", ziel: schmal ? `${person}?gross=1` : person },
    { ansicht: "ganz", name: "Alle", ziel: `/baum/alle?person=${personId}` },
  ];
  return (
    <nav aria-label="Ansicht" className={cn("flex rounded-lg border border-input bg-card p-0.5 print:hidden", className)}>
      {ziele.map(({ ansicht, name, ziel }) => (
        <Link
          key={ansicht}
          to={ziel}
          aria-current={ansicht === aktiv ? "page" : undefined}
          // Am Handy hat jede Ansicht ihre Adresse; dort soll die Wahl vom PC nichts ändern und umgekehrt.
          onClick={() => !schmal && ansicht !== "ganz" && waehleBaumform(ansicht)}
          className="flex min-h-11 schlank:min-h-[max(32px,2rem-2px)] flex-auto items-center justify-center rounded-md px-1 min-[22.5rem]:px-1.5 sm:px-2 text-center leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:bg-primary aria-[current]:text-primary-foreground lg:px-3"
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
