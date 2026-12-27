import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { FotoAufnehmen } from "@/components/FotoAufnehmen";
import { Button } from "@/components/ui/button";
import { verkleinere } from "@/lib/bild";
import { HOECHSTENS_FOTOS } from "@/model/ergaenzung";

export type Bilder = Record<string, { blob: Blob; adresse: string }>;

interface Props {
  name: string;
  fotos: string[];
  onFotos: (fotos: string[]) => void;
  bilder: Bilder;
  onBilder: (wandle: (alt: Bilder) => Bilder) => void;
  hoechstens?: number;
}

/** Bilder auswählen oder aufnehmen, gleich verkleinert und ohne Kameradaten. */
export function Fotowahl({ name, fotos, onFotos, bilder, onBilder, hoechstens = HOECHSTENS_FOTOS }: Props) {
  const id = useId();
  const [meldung, setzeMeldung] = useState("");
  const nimm = async (dateien: File[]) => {
    if (!dateien.length) return;
    const passen = dateien.slice(0, hoechstens - fotos.length);
    setzeMeldung("Fotos werden vorbereitet …");
    const neue: Bilder = {};
    let nicht = 0;
    for (const datei of passen) {
      try {
        const blob = await verkleinere(datei);
        neue[`b${crypto.getRandomValues(new Uint32Array(2)).join("")}`] = { blob, adresse: URL.createObjectURL(blob) };
      } catch {
        nicht++;
      }
    }
    onBilder((alt) => ({ ...alt, ...neue }));
    onFotos([...fotos, ...Object.keys(neue)]);
    setzeMeldung(nicht ? "Ein Bildformat kennt der Browser nicht." : dateien.length > passen.length ? `Höchstens ${hoechstens} Fotos auf einmal.` : "");
  };
  return (
    <div>
      <h3 className="mb-2 text-xl font-semibold">Fotos</h3>
      {fotos.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {fotos.map((f, i) => (
            <li key={f} className="grid justify-items-center gap-1">
              <img src={bilder[f]?.adresse} alt={`Foto ${i + 1} zu ${name}`} className="h-32 max-w-48 rounded-lg border object-cover" />
              <Button type="button" variant="ghost" className="px-2" aria-label={`Foto ${i + 1} entfernen`} onClick={() => onFotos(fotos.filter((x) => x !== f))}><Trash2 aria-hidden="true" />Entfernen</Button>
            </li>
          ))}
        </ul>
      )}
      {fotos.length < hoechstens && (
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" className="border-dashed border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
            <label htmlFor={id} className="cursor-pointer">
              <ImagePlus aria-hidden="true" />
              Foto dazugeben
              <input
                id={id}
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
          <FotoAufnehmen zusatz={`zu ${name}`} onDatei={(d) => void nimm([d])} />
        </div>
      )}
      <p role="status" className="mt-2">{meldung}</p>
    </div>
  );
}
