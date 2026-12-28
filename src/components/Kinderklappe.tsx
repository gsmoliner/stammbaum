import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useKinderOffen } from "@/lib/kinderliste";
import { cn } from "@/lib/utils";
import { paarname } from "@/model/abfragen";
import { useStand } from "@/stand/kontext";

interface Props {
  familieId: string;
  anzahl: number;
  className?: string;
  children: ReactNode;
}

/** „3 Kinder“ zum Auf- und Zuklappen. Auf dem Ausdruck sind immer alle zu sehen. */
export function Kinderklappe({ familieId, anzahl, className, children }: Props) {
  const { baum } = useStand();
  const [offen, schalte] = useKinderOffen(familieId);
  const id = useId();
  const text = anzahl === 1 ? "1 Kind" : `${anzahl} Kinder`;
  const paar = paarname(baum, familieId);
  return (
    <>
      <h3 className="font-sans text-base">
        <Button
          type="button"
          variant="ghost"
          data-knopf="Kinder auf- und zuklappen"
          aria-expanded={offen}
          aria-controls={id}
          aria-label={paar ? `${text} von ${paar}` : text}
          className={cn("px-2 font-semibold", className)}
          onClick={schalte}
        >
          {text}
          <ChevronDown aria-hidden="true" className={cn("transition-transform print:hidden", offen && "rotate-180")} />
        </Button>
      </h3>
      <div id={id} className={offen ? undefined : "hidden print:block"}>{children}</div>
    </>
  );
}
