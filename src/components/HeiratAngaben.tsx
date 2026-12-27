import { useEffect, useId, useRef } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { alleOrte } from "@/model/abfragen";
import type { Heiratsantwort } from "@/model/heirat";
import { wahlNachHeirat, type NameBisher } from "@/model/namen";
import { useStand } from "@/stand/kontext";

/** Einer der beiden; wer gerade erst eingetragen wird, hat noch keine Kennung. */
export type Heiratender = NameBisher & { vorname: string };

interface Props {
  paar: readonly [Heiratender, Heiratender];
  wert: Heiratsantwort;
  onWert: (neu: Heiratsantwort) => void;
}

const ANTWORTEN = [["ja", "Ja"], ["nein", "Nein"], ["unbekannt", "Weiß ich nicht"]] as const;

/** „Verheiratet?“ gleich beim Eintragen des zweiten Partners. Nichts ist vorausgewählt, und mehr als „Ja“ braucht es nicht. */
export function HeiratFragen({ paar, wert, onWert }: Props) {
  const id = useId();
  const kasten = useRef<HTMLFieldSetElement>(null);
  const eben = useRef(false);
  useEffect(() => {
    // Die neuen Felder lägen sonst oft unter dem Rand, und niemand sähe, dass noch etwas kommt.
    if (eben.current) kasten.current?.scrollIntoView({ block: "nearest" });
    eben.current = false;
  }, [wert.verheiratet]);
  const mit = paar.map((p) => p.vorname.trim() || p.nachname.trim());
  return (
    <fieldset ref={kasten} className="grid min-w-0 scroll-mb-24 gap-1 border-t pt-3">
      <legend className="float-left font-medium">{mit[0] && mit[1] ? `Sind oder waren ${mit[0]} und ${mit[1]} verheiratet?` : "Sind oder waren die beiden verheiratet?"}</legend>
      <div className="flex flex-wrap gap-x-6">
        {ANTWORTEN.map(([antwort, text]) => (
          <Label key={antwort} className="min-h-11 text-base font-normal">
            <input type="radio" name={`${id}-verheiratet`} className="size-5 accent-primary" checked={wert.verheiratet === antwort} onChange={() => { eben.current = true; onWert({ ...wert, verheiratet: antwort }); }} />
            {text}
          </Label>
        ))}
      </div>
      {wert.verheiratet === "ja" && <HeiratAngaben paar={paar} wert={wert} onWert={onWert} />}
    </fieldset>
  );
}

/** Datum, Ort und die Namen danach; alles freiwillig. */
export function HeiratAngaben({ paar, wert, onWert }: Props) {
  const { baum } = useStand();
  const id = useId();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <datalist id={`${id}-orte`}>{alleOrte(baum).map((o) => <option key={o} value={o} />)}</datalist>
      <DatumFeld beschriftung="Datum der Hochzeit" wert={wert.datum ?? ""} onWert={(datum) => onWert({ ...wert, datum })} />
      <div className="grid content-start gap-1.5">
        <Label htmlFor={`${id}-ort`}>Ort der Hochzeit</Label>
        <Input id={`${id}-ort`} list={`${id}-orte`} value={wert.ort ?? ""} onChange={(e) => onWert({ ...wert, ort: e.target.value })} autoComplete="off" />
      </div>
      {paar.map((person, i) => (
        <div key={i} className="grid content-start gap-1.5">
          <Label htmlFor={`${id}-name-${i}`}>Wie hieß {person.vorname.trim() || person.nachname.trim() || "die andere Person"} danach?</Label>
          <NativeSelect
            id={`${id}-name-${i}`}
            value={wert.danach?.[i] ?? ""}
            onChange={(e) => onWert({ ...wert, danach: i ? [wert.danach?.[0], e.target.value] : [e.target.value, wert.danach?.[1]] })}
          >
            <NativeSelectOption value="">Bitte wählen</NativeSelectOption>
            {wahlNachHeirat(person, paar[1 - i]!).map((w) => <NativeSelectOption key={w.wert} value={w.wert}>{w.text}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      ))}
    </div>
  );
}
