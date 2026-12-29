import { ChartNoAxesColumn } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { stelleEin, useEinstellung, verstanden } from "@/lib/nutzung";
import { useStand } from "@/stand/kontext";

/** Steht auf jeder Seite, bis man ihn wegtippt: Niemand soll aufgezeichnet werden, ohne es zu wissen. */
export function NutzungHinweis() {
  const { drive } = useStand();
  const einstellung = useEinstellung();
  if (!drive?.email || drive.geteiltVon || !einstellung?.an || einstellung.gesehen === 2) return null;
  return (
    <section aria-label="Hinweis zur Nutzung" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-accent px-4 py-2 print:hidden">
      <p className="flex min-w-0 flex-[1_1_20rem] items-start gap-3 leading-snug">
        <ChartNoAxesColumn aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <span>Die App merkt sich, wie sie bedient wird, damit sie einfacher werden kann: Klicks, Mausbewegungen und Pausen. Keine Namen und nichts, was du eintippst.</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={verstanden}>Verstanden</Button>
        <Button variant="outline" className="bg-card" onClick={() => stelleEin(false)}>Ausschalten</Button>
      </div>
    </section>
  );
}

/** Ein und aus unter „Einstellungen“. */
export function NutzungSchalter() {
  const id = useId();
  const an = !!useEinstellung()?.an;
  return (
    <>
      <div className="flex min-h-11 items-center gap-3">
        <Switch id={id} checked={an} onCheckedChange={stelleEin} />
        <Label htmlFor={id} className="flex min-h-11 items-center text-base">{an ? "Bedienung wird aufgezeichnet" : "Bedienung wird nicht aufgezeichnet"}</Label>
      </div>
      <p className="mt-2 text-muted-foreground">Dazu gehören Klicks, Mausbewegungen, Rollen, Pausen und welche Felder ausgefüllt werden, aber nie Namen oder was darin steht. Beim Ausschalten wird gelöscht, was von diesem Gerät schon aufgezeichnet ist.</p>
      <Button asChild variant="outline" className="mt-4">
        <Link to="/auswertung">
          <ChartNoAxesColumn aria-hidden="true" />
          Auswertung ansehen
        </Link>
      </Button>
    </>
  );
}
