import { useEffect } from "react";
import { Link } from "react-router";
import { waehleBaumform, type Baumform } from "@/lib/baumansicht";
import { merkeBaumreiter } from "@/lib/baumreiter";
import { useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";

/** Über dem Stammbaum. Beim Wechseln bleibt dieselbe Person in der Mitte. Am Handy liegt der große Baum woanders. */
export function Baumumschalter({ aktiv, personId, className }: { aktiv: Baumform | "ganz"; personId: string; className?: string }) {
  const schmal = useSchmal();
  useEffect(() => merkeBaumreiter(aktiv === "ganz" ? "ganz" : "familie"), [aktiv]);
  const person = `/baum/${personId}`;
  const ziele: { ansicht: Baumform | "ganz"; name: string; ziel: string }[] = [
    ...(schmal ? [] : [{ ansicht: "baum" as const, name: "Baum", ziel: person }]),
    { ansicht: "familie", name: "Familie", ziel: person },
    { ansicht: "ganz", name: "Ganzer Stammbaum", ziel: `/baum/alle?person=${personId}` },
  ];
  return (
    <nav aria-label="Ansicht" className={cn("flex rounded-lg border border-input bg-card p-0.5 print:hidden", className)}>
      {ziele.map(({ ansicht, name, ziel }) => (
        <Link
          key={ansicht}
          to={ziel}
          aria-current={ansicht === aktiv ? "page" : undefined}
          // Am Handy gibt es nur eine Form; dort soll die Wahl vom PC nichts ändern und umgekehrt.
          onClick={() => !schmal && ansicht !== "ganz" && waehleBaumform(ansicht)}
          className="flex min-h-11 flex-auto items-center justify-center rounded-md px-2 text-center leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:bg-primary aria-[current]:text-primary-foreground lg:px-3"
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
