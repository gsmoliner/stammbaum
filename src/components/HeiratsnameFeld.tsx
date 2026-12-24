import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { NAME_BLIEB } from "@/model/ergaenzung";

interface Props {
  beschriftung: string;
  /** Leer: nicht bekannt. */
  wert: string;
  onWert: (w: string) => void;
  /** Nachname vor der Hochzeit und Nachname des anderen, soweit bekannt. */
  eigener?: string;
  anderer?: string;
}

const ANDERS = "anders";

/** Nachname nach einer Hochzeit, für Verwandte im Ergänzungslink. Eine Vermutung stellt die App nicht an. */
export function HeiratsnameFeld({ beschriftung, wert, onWert, eigener = "", anderer = "" }: Props) {
  const id = useId();
  const [a, b] = [eigener.trim(), anderer.trim()];
  const namen = b && a !== b ? [b, ...(a ? [`${a}-${b}`, `${b}-${a}`] : [])] : [];
  const [frei, setzeFrei] = useState(false);
  // Auch nach dem Neuladen, oder wenn der Name des anderen inzwischen anders geschrieben ist.
  const selbst = frei || (wert !== "" && wert !== NAME_BLIEB && !namen.includes(wert));
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{beschriftung}</Label>
      <NativeSelect
        id={id}
        value={selbst ? ANDERS : wert}
        onChange={(e) => {
          const anders = e.target.value === ANDERS;
          setzeFrei(anders);
          onWert(anders ? "" : e.target.value);
        }}
      >
        <NativeSelectOption value="">Weiß ich nicht</NativeSelectOption>
        <NativeSelectOption value={NAME_BLIEB}>{a ? `Wie bisher: ${a}` : "Wie bisher"}</NativeSelectOption>
        {namen.map((n) => <NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
        <NativeSelectOption value={ANDERS}>{namen.length ? "Anderer Name" : "Neuer Name"}</NativeSelectOption>
      </NativeSelect>
      {selbst && (
        <Input
          aria-label={`${beschriftung}: neuer Name`}
          placeholder="Neuer Nachname"
          value={wert}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => {
            setzeFrei(true);
            // Das Zeichen für „Wie bisher“ ist kein Name.
            onWert(e.target.value === NAME_BLIEB ? "" : e.target.value);
          }}
        />
      )}
    </div>
  );
}
