import { useEffect } from "react";
import { Link } from "react-router";
import { merkeBaumreiter, type Baumreiter } from "@/lib/baumreiter";
import { cn } from "@/lib/utils";

/** Am Handy oben im Reiter „Baum“. Beim Wechseln bleibt dieselbe Person in der Mitte. */
export function Baumumschalter({ aktiv, personId, className }: { aktiv: Baumreiter; personId: string; className?: string }) {
  useEffect(() => merkeBaumreiter(aktiv), [aktiv]);
  const ziele = [
    { reiter: "familie", name: "Familie", ziel: `/baum/${personId}` },
    { reiter: "ganz", name: "Ganzer Stammbaum", ziel: `/baum/alle?person=${personId}` },
  ] as const;
  return (
    <nav aria-label="Ansicht" className={cn("flex rounded-lg border border-input bg-card p-0.5", className)}>
      {ziele.map(({ reiter, name, ziel }) => (
        <Link
          key={reiter}
          to={ziel}
          aria-current={reiter === aktiv ? "page" : undefined}
          className="flex min-h-11 flex-auto items-center justify-center rounded-md px-2 text-center leading-tight font-medium outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring aria-[current]:bg-primary aria-[current]:text-primary-foreground"
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
