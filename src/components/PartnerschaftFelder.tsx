import { useId, useState } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { alleOrte, kurzName, partnerIds } from "@/model/abfragen";
import { wahlNachHeirat, type Namenswahl } from "@/model/namen";
import { fielenWeg, fragtNachHeiratsname, wahlenNachScheidung, type Paarstand, type Partnerschaft } from "@/model/partnerschaft";
import type { Familie, Person } from "@/model/typen";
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
  const paar = partnerIds(familie).flatMap((p) => baum.personen[p] ?? []);
  const waehle = (stand: Paarstand) => onWert({ ...wert, stand });
  const verheiratet = wert.stand === "verheiratet" || wert.stand === "geschieden";
  const spalten = cn("grid min-w-0 gap-4 sm:grid-cols-2", breit && "xl:grid-cols-3 lg:gap-y-2");

  const angaben = (art: "heirat" | "scheidung", datumswort: string, ortswort: string) => (
    <>
      <DatumFeld beschriftung={datumswort} wert={wert[art].datum} onWert={(datum) => onWert({ ...wert, [art]: { ...wert[art], datum } })} />
      <div className="grid content-start gap-1.5">
        <Label htmlFor={`${id}-${art}`}>{ortswort}</Label>
        <Input id={`${id}-${art}`} list={`${id}-orte`} value={wert[art].ort} onChange={(e) => onWert({ ...wert, [art]: { ...wert[art], ort: e.target.value } })} autoComplete="off" />
      </div>
    </>
  );
  const namensfrage = (feld: "nachHeirat" | "nachScheidung", person: Person, wahl: Namenswahl[], text: string) => (
    <div key={`${feld} ${person.id}`} className="grid content-start gap-1.5">
      <Label htmlFor={`${id}-${feld}-${person.id}`}>Wie hieß {person.vorname || kurzName(person)} {text}?</Label>
      <NativeSelect id={`${id}-${feld}-${person.id}`} value={wert[feld][person.id] ?? ""} onChange={(e) => onWert({ ...wert, [feld]: { ...wert[feld], [person.id]: e.target.value } })}>
        <NativeSelectOption value="">Bitte wählen</NativeSelectOption>
        {wahl.map((w) => <NativeSelectOption key={w.wert} value={w.wert}>{w.text}</NativeSelectOption>)}
      </NativeSelect>
    </div>
  );

  return (
    <div className="grid gap-4 lg:gap-3">
      <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
      <div role="group" aria-label={`${paar.map(kurzName).join(" und ")}: verheiratet?`} className="grid max-w-xl grid-cols-3 gap-2">
        {STAENDE.map(([stand, text]) => (
          <Button
            key={stand}
            type="button"
            variant="outline"
            aria-pressed={wert.stand === stand}
            onClick={() => (fielenWeg(familie, stand).length && wert.stand !== stand ? setzeFrage(stand) : waehle(stand))}
            className="h-auto min-h-12 border-input bg-card px-2 py-1.5 leading-tight whitespace-normal dicht:h-auto dicht:min-h-10 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {text}
          </Button>
        ))}
      </div>
      {verheiratet && (
        <div className={spalten}>
          {angaben("heirat", "Datum der Hochzeit", "Ort der Hochzeit")}
          {paar.length === 2 && fragtNachHeiratsname(familie, wert) && paar.map((p, i) => namensfrage("nachHeirat", p, wahlNachHeirat(p, paar[1 - i]!), "danach"))}
        </div>
      )}
      {wert.stand === "geschieden" && (
        <div className={spalten}>
          {angaben("scheidung", "Datum der Scheidung", "Ort der Scheidung")}
          {wahlenNachScheidung(baum, familie, wert).map(({ person, wahl }) => namensfrage("nachScheidung", person, wahl, "nach der Scheidung"))}
        </div>
      )}
      <AlertDialog open={!!frage} onOpenChange={(offen) => !offen && setzeFrage(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{frage === "unverheiratet" ? "Heirat entfernen?" : "Scheidung entfernen?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {frage === "unverheiratet"
                ? "Beim Speichern verschwindet, was zu Heirat und Scheidung eingetragen ist. Sind die beiden geschieden, wähle „Geschieden“."
                : "Beim Speichern verschwindet, was zur Scheidung eingetragen ist. Die Heirat bleibt."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => waehle(frage!)}>Entfernen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
