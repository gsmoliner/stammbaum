import { useId, useState } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { NamensfrageFeld } from "@/components/NamensfrageFeld";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { alleOrte, kurzName, partnerIds } from "@/model/abfragen";
import { leseDatum } from "@/model/datum";
import { fragenNachHeirat, type Namensfrage } from "@/model/ehename";
import { ehenamenVon, fielenWeg, wahlenNachScheidung, type Paarstand, type Partnerschaft } from "@/model/partnerschaft";
import type { Familie } from "@/model/typen";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

const STAENDE = [["verheiratet", "Verheiratet"], ["geschieden", "Geschieden"], ["unverheiratet", "Nicht verheiratet"]] as const;

interface Props {
  familie: Familie;
  wert: Partnerschaft;
  onWert: (neu: Partnerschaft) => void;
  /** Im Formular „Leben“ drei Felder nebeneinander, im Fenster zwei. */
  breit?: boolean;
}

/** Verheiratet, geschieden oder nicht, und darunter nur, was dazu passt. Dieselben Felder im Fenster und unter „Leben“. */
export function PartnerschaftFelder({ familie, wert, onWert, breit }: Props) {
  const { baum } = useStand();
  const id = useId();
  const [frage, setzeFrage] = useState<Paarstand>();
  const [namenWeg, setzeNamenWeg] = useState(false);
  const paar = partnerIds(familie).flatMap((p) => baum.personen[p] ?? []);
  const waehle = (stand: Paarstand) => onWert({ ...wert, stand, ehenamenWeg: undefined });
  const frageNach = (stand: Paarstand) => {
    setzeNamenWeg(false);
    setzeFrage(stand);
  };
  const verheiratet = wert.stand === "verheiratet" || wert.stand === "geschieden";
  const spalten = cn("felder grid min-w-0 gap-4 sm:grid-cols-2", breit && "xl:grid-cols-3 lg:gap-y-2");

  const angaben = (art: "heirat" | "scheidung", datumswort: string, ortswort: string) => (
    <>
      <DatumFeld beschriftung={datumswort} wert={wert[art].datum} onWert={(datum) => onWert({ ...wert, [art]: { ...wert[art], datum } })} />
      <div className="grid content-start gap-1.5">
        <Label htmlFor={`${id}-${art}`}>{ortswort}</Label>
        <Input id={`${id}-${art}`} list={`${id}-orte`} value={wert[art].ort} onChange={(e) => onWert({ ...wert, [art]: { ...wert[art], ort: e.target.value } })} autoComplete="off" />
      </div>
    </>
  );
  const namensfrage = (feld: "nachHeirat" | "nachScheidung", { person, wahl, bisher }: Namensfrage, text: string) => (
    <NamensfrageFeld
      key={`${feld} ${person.id}`}
      beschriftung={`Wie hieß ${person.vorname || kurzName(person)} ${text}?`}
      wahl={wahl}
      wert={wert[feld][person.id] ?? ""}
      eingetragen={!!bisher}
      onWert={(name) => onWert({ ...wert, [feld]: { ...wert[feld], [person.id]: name } })}
    />
  );
  const ehenamen = ehenamenVon(baum, familie);
  const zu = () => setzeFrage(undefined);

  return (
    <div className="grid gap-4 lg:gap-3">
      <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
      <div role="group" aria-label={`${paar.map(kurzName).join(" und ")}: verheiratet?`} className="grid max-w-xl grid-cols-3 gap-2 gross:flex gross:flex-wrap gross:*:flex-auto">
        {STAENDE.map(([stand, text]) => (
          <Button
            key={stand}
            type="button"
            variant="outline"
            aria-pressed={wert.stand === stand}
            onClick={() => (fielenWeg(familie, stand).length && wert.stand !== stand ? frageNach(stand) : waehle(stand))}
            className="h-auto min-h-12 border-input bg-card px-2 py-1.5 leading-tight whitespace-normal dicht:h-auto dicht:min-h-10 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {text}
          </Button>
        ))}
      </div>
      {verheiratet && (
        <div className={spalten}>
          {angaben("heirat", "Datum der Hochzeit", "Ort der Hochzeit")}
          {fragenNachHeirat(baum, familie, leseDatum(wert.heirat.datum)).map((f) => namensfrage("nachHeirat", f, "danach"))}
        </div>
      )}
      {wert.stand === "geschieden" && (
        <div className={spalten}>
          {angaben("scheidung", "Datum der Scheidung", "Ort der Scheidung")}
          {wahlenNachScheidung(baum, familie, wert).map((f) => namensfrage("nachScheidung", f, "nach der Scheidung"))}
        </div>
      )}
      <AlertDialog open={!!frage} onOpenChange={(offen) => !offen && zu()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{frage === "unverheiratet" ? "Hochzeit entfernen?" : "Scheidung entfernen?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {frage === "unverheiratet"
                ? "Beim Speichern verschwindet, was zu Hochzeit und Scheidung eingetragen ist. Sind die beiden geschieden, wähle „Geschieden“."
                : "Beim Speichern verschwindet, was zur Scheidung eingetragen ist. Die Hochzeit bleibt."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {frage === "unverheiratet" && ehenamen.length > 0 && (
            <Label className="min-h-11 items-start gap-3 text-base leading-snug font-normal">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-primary" checked={namenWeg} onChange={(e) => setzeNamenWeg(e.target.checked)} />
              Auch den Namen nach der Hochzeit entfernen: {ehenamen.map(({ person, name }) => [person.vorname, name].filter(Boolean).join(" ")).join(", ")}
            </Label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => onWert({ ...wert, stand: frage, ehenamenWeg: (frage === "unverheiratet" && namenWeg) || undefined })}>Entfernen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
