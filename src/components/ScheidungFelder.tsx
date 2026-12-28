import { DatumFeld } from "@/components/DatumFeld";
import { Textfeld } from "@/components/Textfeld";
import { Haken } from "@/components/VerstorbenFelder";
import { LEERE_ZEILE, type Ehe } from "@/model/ergaenzung";

interface FelderProps {
  beschriftung: string;
  wert: Pick<Ehe, "geschieden" | "scheidungsdatum" | "scheidungsort">;
  onWert: (neu: Pick<Ehe, "geschieden" | "scheidungsdatum" | "scheidungsort">) => void;
}

/** Häkchen für die Scheidung, darunter Datum und Ort; beides freiwillig. */
export function ScheidungFelder({ beschriftung, wert, onWert }: FelderProps) {
  return (
    <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
      <Haken className="sm:col-span-2" beschriftung={beschriftung} an={!!wert.geschieden} onAn={(ja) => onWert({ geschieden: ja || undefined, scheidungsdatum: undefined, scheidungsort: undefined })} />
      {wert.geschieden && (
        <>
          <DatumFeld beschriftung="Datum der Scheidung" wert={wert.scheidungsdatum ?? ""} onWert={(scheidungsdatum) => onWert({ ...wert, scheidungsdatum })} />
          <Textfeld beschriftung="Ort der Scheidung" hinweis="Unbekannt? Dann lass beides leer." wert={wert.scheidungsort ?? ""} onWert={(scheidungsort) => onWert({ ...wert, scheidungsort })} />
        </>
      )}
    </div>
  );
}

interface BekanntProps {
  paare: { familieId: string; vorname: string; nachname: string; name: string }[];
  ehen: Ehe[];
  onEhen: (ehen: Ehe[]) => void;
}

/** Wer den Stammbaum sieht, hakt nur an, von wem; tippen muss er den Namen nicht. */
export function ScheidungVonBekannten({ paare, ehen, onEhen }: BekanntProps) {
  return (
    <div className="grid gap-3">
      <h2 className="text-xl font-semibold">Scheidung</h2>
      {paare.map(({ familieId, vorname, nachname, name }) => {
        const wert = ehen.find((e) => e.familieId === familieId) ?? { ...LEERE_ZEILE, familieId, vorname, nachname };
        return (
          <ScheidungFelder
            key={familieId}
            beschriftung={`Geschieden von ${name}`}
            wert={wert}
            onWert={(neu) => onEhen([...ehen.filter((e) => e.familieId !== familieId), ...(neu.geschieden ? [{ ...wert, ...neu }] : [])])}
          />
        );
      })}
    </div>
  );
}

/** Im Ergänzungslink steht nicht, was schon eingetragen ist: Da nennt man selbst, von wem. */
export function ScheidungOhneStammbaum({ ehen, onEhen }: Omit<BekanntProps, "paare">) {
  const wert = ehen[0] ?? LEERE_ZEILE;
  return (
    <div>
      <h3 className="mb-1 text-xl font-semibold">Scheidung</h3>
      <div className="grid gap-4">
        <ScheidungFelder beschriftung="Inzwischen geschieden" wert={wert} onWert={(neu) => onEhen(neu.geschieden ? [{ ...wert, ...neu }] : [])} />
        {wert.geschieden && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Textfeld beschriftung="Geschieden von (Vorname)" wert={wert.vorname} onWert={(vorname) => onEhen([{ ...wert, vorname }])} />
            <Textfeld beschriftung="Geschieden von (Nachname)" wert={wert.nachname} onWert={(nachname) => onEhen([{ ...wert, nachname }])} />
          </div>
        )}
      </div>
    </div>
  );
}
