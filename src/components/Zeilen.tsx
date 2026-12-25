import { Plus, Trash2 } from "lucide-react";
import { useId, type ReactNode } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { Textfeld } from "@/components/Textfeld";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { LEERE_ZEILE, type Ehe } from "@/model/ergaenzung";
import type { Geschlecht } from "@/model/typen";

interface ZeilenProps {
  titel: string;
  einzeln: string;
  datum: string;
  ort: string;
  knopf: string;
  zeilen: Ehe[];
  onZeilen: (zeilen: Ehe[]) => void;
  /** Weitere Felder je Zeile. */
  danach?: (zeile: Ehe, setze: (neu: Partial<Ehe>) => void) => ReactNode;
}

/** Hochzeiten oder Kinder, von Verwandten eingetragen. */
export function Zeilen({ titel, einzeln, datum, ort, knopf, zeilen, onZeilen, danach }: ZeilenProps) {
  const id = useId();
  const setze = (nr: number, neu: Partial<Ehe>) => onZeilen(zeilen.map((z, i) => (i === nr ? { ...z, ...neu } : z)));
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold">{titel}</h3>
      {zeilen.map((z, nr) => (
        <fieldset key={nr} className="mb-4 grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
          <legend className="px-1 font-medium">{zeilen.length > 1 ? `${einzeln} ${nr + 1}` : einzeln}</legend>
          <Textfeld beschriftung="Vorname" wert={z.vorname} onWert={(vorname) => setze(nr, { vorname })} />
          <Textfeld beschriftung="Nachname" wert={z.nachname} onWert={(nachname) => setze(nr, { nachname })} />
          <DatumFeld beschriftung={datum} wert={z.datum} onWert={(d) => setze(nr, { datum: d })} />
          <Textfeld beschriftung={ort} wert={z.ort} onWert={(o) => setze(nr, { ort: o })} />
          <div className="grid content-start gap-1.5">
            <Label htmlFor={`${id}-${nr}`}>Geschlecht</Label>
            <NativeSelect id={`${id}-${nr}`} value={z.geschlecht} onChange={(e) => setze(nr, { geschlecht: e.target.value as Geschlecht })}>
              <NativeSelectOption value="u">Keine Angabe</NativeSelectOption>
              <NativeSelectOption value="w">Weiblich</NativeSelectOption>
              <NativeSelectOption value="m">Männlich</NativeSelectOption>
            </NativeSelect>
          </div>
          {danach?.(z, (neu) => setze(nr, neu))}
          <Button type="button" variant="ghost" className="justify-self-start self-end px-2" onClick={() => onZeilen(zeilen.filter((_, i) => i !== nr))}><Trash2 aria-hidden="true" />Entfernen</Button>
        </fieldset>
      ))}
      <Button type="button" variant="outline" onClick={() => onZeilen([...zeilen, LEERE_ZEILE])}><Plus aria-hidden="true" />{knopf}</Button>
    </div>
  );
}
