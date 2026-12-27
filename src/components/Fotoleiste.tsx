import { ImageOff, ImagePlus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { FotoAufnehmen } from "@/components/FotoAufnehmen";
import { FotoDialog } from "@/components/FotoDialog";
import { Leistenkopf } from "@/components/Leistenkopf";
import { Button } from "@/components/ui/button";
import { verkleinere } from "@/lib/bild";
import { cn } from "@/lib/utils";
import { vollerName } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import { fuegeFotosHinzu } from "@/model/fotos";
import { fuegeHoffotosHinzu, hofVon } from "@/model/hoefe";
import type { Medium, Person } from "@/model/typen";
import type { Fotoeintrag } from "@/speicher/fotos";
import { useFoto, useStand } from "@/stand/kontext";

/** Fotos einer Person oder eines Hofs, antippbar, und das Hinzufügen neuer. Mit `titel` stehen die Knöpfe neben der Überschrift, `aktion` dahinter, sobald es Fotos gibt. */
export function Fotoleiste({ person, hof = "", titel, aktion }: { titel?: string; aktion?: ReactNode } & ({ person: Person; hof?: never } | { person?: never; hof: string })) {
  const { baum, fotos, aendere, gast } = useStand();
  const id = useId();
  const [offenId, setzeOffenId] = useState<string>();
  const [meldung, setzeMeldung] = useState("");
  const medien = ((person ?? hofVon(baum, hof))?.medienIds ?? []).flatMap((m) => baum.medien[m] ?? []);

  const nimm = async (dateien: File[]) => {
    if (!dateien.length) return;
    setzeMeldung(dateien.length === 1 ? "Foto wird vorbereitet …" : `${dateien.length} Fotos werden vorbereitet …`);
    const neue: Fotoeintrag[] = [];
    const nicht: string[] = [];
    for (const datei of dateien) {
      try {
        neue.push({ id: neueId("m"), klein: await verkleinere(datei), offen: true, original: { daten: datei, name: datei.name } });
      } catch {
        nicht.push(datei.name);
      }
    }
    try {
      await fotos.lege(neue);
    } catch {
      return setzeMeldung("Die Fotos ließen sich nicht speichern. Vielleicht ist der Speicher dieses Browsers voll.");
    }
    if (neue.length) {
      aendere(neue.length === 1 ? "Foto hinzugefügt" : `${neue.length} Fotos hinzugefügt`, (stand, wer) =>
        person
          ? fuegeFotosHinzu(stand, neue.map((n) => ({ id: n.id, dateiname: n.original!.name, personId: person.id })), wer)
          : fuegeHoffotosHinzu(stand, hof, neue.map((n) => ({ id: n.id, dateiname: n.original!.name })), wer),
      );
    }
    setzeMeldung(nicht.length ? `Dieses Bildformat kennt der Browser nicht: ${nicht.join(", ")}` : "");
  };

  const knoepfe = !gast && (
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="outline" className="border-dashed border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
        <label htmlFor={`${id}-datei`} className="cursor-pointer">
          <ImagePlus aria-hidden="true" />
          Foto hinzufügen
          <input
            id={`${id}-datei`}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            // Sonst bliebe dieselbe Datei beim zweiten Mal unbemerkt.
            onClick={(e) => (e.currentTarget.value = "")}
            onChange={(e) => void nimm([...(e.target.files ?? [])])}
          />
        </label>
      </Button>
      <FotoAufnehmen onDatei={(d) => void nimm([d])} />
      {medien.length > 0 && aktion}
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:gap-3">
      <Leistenkopf titel={titel} knoepfe={knoepfe} />
      {medien.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {medien.map((m) => <li key={m.id}><Vorschaubild medium={m} von={person ? `von ${vollerName(person)}` : `vom Hof ${hof}`} klein={!!person} onKlick={() => setzeOffenId(m.id)} /></li>)}
        </ul>
      )}
      {meldung && <p role="status">{meldung}</p>}
      {offenId && <FotoDialog medienId={offenId} onZu={() => setzeOffenId(undefined)} />}
    </div>
  );
}

function Vorschaubild({ medium, von, klein, onKlick }: { medium: Medium; von: string; klein: boolean; onKlick: () => void }) {
  const adresse = useFoto(medium.id);
  const name = medium.titel ?? `Foto ${von}`;
  return (
    <button
      type="button"
      onClick={onKlick}
      aria-label={adresse ? `${name} ansehen` : `Fehlendes Bild ${medium.dateiname}`}
      className={cn("flex h-36 min-w-24 cursor-pointer items-center justify-center overflow-hidden rounded-lg border bg-muted outline-none hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring", klein && "lg:h-24 lg:min-w-18")}
    >
      {adresse ? (
        <img src={adresse} alt="" className="h-full max-w-64 object-cover" />
      ) : (
        <span className="flex max-w-40 flex-col items-center gap-1 px-3 leading-snug">
          <ImageOff aria-hidden="true" className="size-6" />
          <span>Bild fehlt noch</span>
        </span>
      )}
    </button>
  );
}
