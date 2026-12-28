import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { getippterName, selbstGetippt } from "@/model/ehename";
import type { Namenswahl } from "@/model/namen";

interface Props {
  beschriftung: string;
  wahl: Namenswahl[];
  wert: string;
  onWert: (wert: string) => void;
  /** Schon eingetragen: Dann gibt es kein „Bitte wählen“, zu dem man zurückkönnte. */
  eingetragen?: boolean;
}

const ANDERS = "anders";

/** Nachname nach einer Hochzeit oder Scheidung: die naheliegenden zur Auswahl, jeder andere zum Eintippen. */
export function NamensfrageFeld({ beschriftung, wahl, wert, onWert, eingetragen }: Props) {
  const id = useId();
  const getippt = getippterName(wert);
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{beschriftung}</Label>
      <NativeSelect id={id} value={getippt === undefined ? wert : ANDERS} onChange={(e) => onWert(e.target.value === ANDERS ? selbstGetippt("") : e.target.value)}>
        {!eingetragen && <NativeSelectOption value="">Bitte wählen</NativeSelectOption>}
        {wahl.map((w) => <NativeSelectOption key={w.wert} value={w.wert}>{w.text}</NativeSelectOption>)}
        <NativeSelectOption value={ANDERS}>Anderer Name</NativeSelectOption>
      </NativeSelect>
      {getippt !== undefined && (
        <Input aria-label={`${beschriftung} Anderer Name`} placeholder="Neuer Nachname" value={getippt} maxLength={200} autoComplete="off" onChange={(e) => onWert(selbstGetippt(e.target.value))} />
      )}
    </div>
  );
}
