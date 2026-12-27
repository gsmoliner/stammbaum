import { ALargeSmall, Expand, Settings, UserPlus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Aktualisieren } from "@/components/Aktualisieren";
import { DatenschutzLink } from "@/components/DatenschutzLink";
import { useMenuegruppen } from "@/components/menue";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Speicherampel } from "@/components/Speicherampel";
import { Zugang } from "@/components/Rahmen";
import { VerbesserungVorschlagen } from "@/components/Verbesserung";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

/** Am Handy der Platz für alles, was nicht in die untere Leiste passt. */
export function Mehr() {
  const [neu, setzeNeu] = useState(false);
  const navigiere = useNavigate();
  const id = useId();
  const { gast, drive } = useStand();
  const gruppen = useMenuegruppen();
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 kompakt:gap-2.5 kompakt:py-5">
      <h1 className="text-3xl font-semibold">Mehr</h1>
      {drive?.geteiltVon && <p className="-mt-4 text-muted-foreground">Gemeinsam mit {drive.geteiltVon}</p>}
      <VerbesserungVorschlagen size="lg" className="border-input bg-card" />
      <Speicherampel />
      {!gast && (
        <Button size="lg" onClick={() => setzeNeu(true)}>
          <UserPlus aria-hidden="true" />
          Person hinzufügen
        </Button>
      )}
      {gruppen.map(({ titel, punkte }, i) => (
        <section key={titel} aria-labelledby={`${id}-${i}`} className="grid grid-cols-2 gap-3 kompakt:gap-2">
          <h2 id={`${id}-${i}`} className="col-span-2 mt-1 text-xl font-semibold">{titel}</h2>
          {i === 0 && <Punkt kachel ziel="/baum/alle" symbol={<Expand aria-hidden="true" />}>Ganzer Stammbaum</Punkt>}
          {punkte.map((p) => <Punkt kachel key={p.ziel} ziel={p.ziel} symbol={p.symbol}>{p.name}</Punkt>)}
        </section>
      ))}
      <div className="mt-1 grid gap-3 border-t pt-4 kompakt:gap-2 kompakt:pt-3">
        {gast ? (
          <>
            <Punkt ziel="/anzeige" symbol={<ALargeSmall aria-hidden="true" />}>Anzeige: Größe und Farben</Punkt>
            <Aktualisieren size="lg" variant="outline" className="border-input bg-card" />
          </>
        ) : (
          <Punkt ziel="/einstellungen" symbol={<Settings aria-hidden="true" />}>Einstellungen</Punkt>
        )}
      </div>
      <Zugang />
      <DatenschutzLink />
      {neu && <PersonHinzufuegen onZu={() => setzeNeu(false)} onFertig={(p) => void navigiere(`/person/${p.id}`)} />}
    </div>
  );
}

/** `kachel`: zwei nebeneinander, das Symbol darüber, damit auch „Geburtstagskalender“ Platz hat. */
function Punkt({ ziel, symbol, kachel, children }: { ziel: string; symbol: ReactNode; kachel?: boolean; children: ReactNode }) {
  return (
    <Button asChild size="lg" variant="outline" className={cn("border-input bg-card", kachel && "h-auto min-h-18 min-w-0 flex-col gap-1 px-1 py-2 text-center text-base leading-tight whitespace-normal has-[>svg]:px-1")}>
      <Link to={ziel}>{symbol}{children}</Link>
    </Button>
  );
}
