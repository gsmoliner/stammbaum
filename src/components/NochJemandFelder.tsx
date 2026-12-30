import { Plus, Trash2 } from "lucide-react";
import { useId } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { Textfeld } from "@/components/Textfeld";
import { VerstorbenFelder } from "@/components/VerstorbenFelder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { LAENGSTES_VERTRAULICHES, LEERE_PERSON, ROLLEN, type NochJemand, type Rolle } from "@/model/nochjemand";

interface Props {
  /** Zu wem die fehlenden Personen gehören; „du“, wenn das Formular an diese Person selbst geht. */
  name: string;
  du: boolean;
  /** Im Familien-Link steht der Stammbaum daneben, im Ergänzungslink nicht. */
  siehtStammbaum?: boolean;
  zeilen: NochJemand[];
  onZeilen: (zeilen: NochJemand[]) => void;
}

/** „Ah, der hatte ja noch einen Bruder“: fehlende nächste Verwandte vorschlagen. */
export function NochJemandFelder({ name, du, siehtStammbaum, zeilen, onZeilen }: Props) {
  const id = useId();
  const setze = (nr: number, neu: Partial<NochJemand>) => onZeilen(zeilen.map((z, i) => (i === nr ? { ...z, ...neu } : z)));
  return (
    <div>
      <h3 className="mb-1 text-xl font-semibold">Da fehlt noch jemand?</h3>
      <p className="mb-3 text-muted-foreground">
        {du ? "Geschwister, Kinder, Partner oder Eltern von dir" : `Geschwister, Kinder, Partner oder Eltern von ${name}`}, die im Stammbaum fehlen könnten.{!siehtStammbaum && " Was dort schon steht, zeigt dieses Formular nicht."}
      </p>
      {zeilen.map((z, nr) => {
        const { art, name: rolle } = ROLLEN[z.rolle];
        return (
          <fieldset key={nr} className="mb-4 grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
            <legend className="px-1 font-medium">{`Fehlende Person${zeilen.length > 1 ? ` ${nr + 1}` : ""}`}</legend>
            <div className="grid content-start gap-1.5 sm:col-span-2">
              <Label htmlFor={`${id}-${nr}-rolle`}>{du ? "Wer ist das für dich?" : `Wer war das für ${name}?`}</Label>
              <NativeSelect id={`${id}-${nr}-rolle`} value={z.rolle} onChange={(e) => setze(nr, { rolle: e.target.value as Rolle, andere: false })}>
                {Object.entries(ROLLEN).map(([wert, r]) => <NativeSelectOption key={wert} value={wert}>{r.name}</NativeSelectOption>)}
              </NativeSelect>
            </div>
            <Textfeld beschriftung="Vorname" wert={z.vorname} onWert={(vorname) => setze(nr, { vorname })} />
            <Textfeld beschriftung="Nachname" wert={z.nachname} onWert={(nachname) => setze(nr, { nachname })} />
            <DatumFeld beschriftung="Geburtsdatum" wert={z.geburt} onWert={(geburt) => setze(nr, { geburt })} />
            <VerstorbenFelder verstorben={!!z.verstorben} tod={z.tod} geburt={z.geburt} onWert={({ verstorben, tod }) => setze(nr, { tod, verstorben: verstorben || undefined })} className="sm:pt-7" />
            <Textfeld beschriftung="Woher weißt du das?" hinweis="Zum Beispiel: von Oma erzählt, Taufbuch, Sterbebild" wert={z.quelle} onWert={(quelle) => setze(nr, { quelle })} className="sm:col-span-2" />
            {art === "kind" && (
              <Label htmlFor={`${id}-${nr}-andere`} className="min-h-11 items-center gap-3 text-base leading-snug font-normal sm:col-span-2">
                <input id={`${id}-${nr}-andere`} type="checkbox" className="size-5 shrink-0 accent-primary" checked={z.andere} onChange={(e) => setze(nr, { andere: e.target.checked })} />
                {rolle} aus einer anderen Beziehung
              </Label>
            )}
            <div className="grid content-start gap-1.5 sm:col-span-2">
              <Label htmlFor={`${id}-${nr}-vertraulich`}>Vertraulich dazu</Label>
              <Textarea id={`${id}-${nr}-vertraulich`} rows={2} maxLength={LAENGSTES_VERTRAULICHES} value={z.vertraulich} onChange={(e) => setze(nr, { vertraulich: e.target.value })} aria-describedby={`${id}-${nr}-hinweis`} />
              <p id={`${id}-${nr}-hinweis`} className="text-muted-foreground">Lesen nur die, die am Stammbaum mitarbeiten. Es kommt nie in den Link für die Familie und in kein Buch.</p>
            </div>
            <Button type="button" variant="ghost" className="justify-self-start px-2" onClick={() => onZeilen(zeilen.filter((_, i) => i !== nr))}><Trash2 aria-hidden="true" />Entfernen</Button>
          </fieldset>
        );
      })}
      <Button type="button" variant="outline" onClick={() => onZeilen([...zeilen, LEERE_PERSON])}><Plus aria-hidden="true" />Person vorschlagen</Button>
    </div>
  );
}
