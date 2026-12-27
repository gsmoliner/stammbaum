import { AudioLines, FilePlus2, FileText, Image, Mail } from "lucide-react";
import { useId, useState } from "react";
import { DokumentDialog } from "@/components/DokumentDialog";
import { FotoAufnehmen } from "@/components/FotoAufnehmen";
import { Leistenkopf } from "@/components/Leistenkopf";
import { Button } from "@/components/ui/button";
import { verkleinere } from "@/lib/bild";
import { neueId } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { DOKUMENTARTEN, dokumenteVon, dokumentName, erstBeimOeffnen, formatVon, GROESSTES } from "@/model/dokumente";
import { fuegeFotosHinzu } from "@/model/fotos";
import type { Medium, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Schrift muss lesbar bleiben, daher größer als bei Fotos. */
const LAENGSTE_SEITE = 2400;

/** Urkunden, Briefe, Sterbebilder und Tonaufnahmen einer Person. */
export function Dokumente({ person, titel }: { person: Person; titel?: string }) {
  const { baum, fotos, aendere, gast, drive } = useStand();
  const id = useId();
  const [offen, setzeOffen] = useState<{ id: string; neu?: boolean }>();
  const [meldung, setzeMeldung] = useState("");
  const liste = dokumenteVon(baum, person);

  const nimm = async (datei: File) => {
    setzeMeldung("Datei wird vorbereitet …");
    const medienId = neueId("m");
    let fehler = "Diese Datei kennt die App nicht. Es gehen Bilder, PDF und Tonaufnahmen.";
    try {
      const format = await formatVon(datei);
      if (datei.size > GROESSTES) fehler = "Die Datei ist zu groß. Möglich sind höchstens 50 MB.";
      // Große Dateien liegen im Ordner des Eigentümers, und dort kann ein Bearbeiter nichts ablegen.
      else if (format && drive?.geteiltVon && erstBeimOeffnen({ dokument: { art: "urkunde", format, groesse: datei.size } })) {
        fehler = "Für einen gemeinsamen Stammbaum ist die Datei zu groß. PDF und Ton gehen dort bis 2 MB.";
      }
      else if (format) {
        const klein = format === "bild" ? await verkleinere(datei, LAENGSTE_SEITE) : datei;
        fehler = "Die Datei ließ sich nicht speichern. Vielleicht ist der Speicher dieses Browsers voll.";
        const dokument = { art: format === "ton" ? "ton" : "urkunde", format, groesse: datei.size } as const;
        const offen = !erstBeimOeffnen({ dokument });
        await fotos.lege([{ id: medienId, klein, offen, original: { daten: datei, name: datei.name } }]);
        aendere("Dokument hinzugefügt", (stand, wer) => fuegeFotosHinzu(stand, [{ id: medienId, dateiname: datei.name, personId: person.id, dokument }], wer));
        setzeOffen({ id: medienId, neu: true });
        fehler = "";
      }
    } catch {
      // Der Text steht schon in `fehler`.
    }
    setzeMeldung(fehler);
  };

  const knoepfe = !gast && (
    <div className="flex flex-wrap gap-3">
      <Button asChild variant="outline" className="border-dashed border-input bg-card has-focus-visible:ring-[3px] has-focus-visible:ring-ring">
        <label htmlFor={`${id}-datei`} className="cursor-pointer">
          <FilePlus2 aria-hidden="true" />
          Dokument hinzufügen
          <input
            id={`${id}-datei`}
            type="file"
            accept="image/*,application/pdf,audio/*,.m4a,.opus,.amr"
            className="sr-only"
            // Sonst bliebe dieselbe Datei beim zweiten Mal unbemerkt.
            onClick={(e) => (e.currentTarget.value = "")}
            onChange={(e) => {
              const [datei] = e.target.files ?? [];
              if (datei) void nimm(datei);
            }}
          />
        </label>
      </Button>
      <FotoAufnehmen zusatz="für Dokumente" onDatei={(d) => void nimm(d)} />
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:gap-3">
      <Leistenkopf titel={titel} knoepfe={knoepfe} />
      {liste.length > 0 && (
        <ul className="-mx-2 grid gap-x-4 sm:grid-cols-2">
          {liste.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => setzeOffen({ id: m.id })}
                className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:size-6 [&_svg]:shrink-0 [&_svg]:text-primary"
              >
                <Symbol medium={m} />
                <span className="min-w-0 wrap-break-word">
                  <span className="block font-semibold">{dokumentName(m)}</span>
                  <span className="block text-muted-foreground">{[DOKUMENTARTEN[m.dokument!.art], m.datum && zeigeDatum(m.datum)].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {meldung && <p role="status">{meldung}</p>}
      {offen && <DokumentDialog medienId={offen.id} neu={offen.neu} onZu={() => setzeOffen(undefined)} />}
    </div>
  );
}

function Symbol({ medium }: { medium: Medium }) {
  const { art, format } = medium.dokument!;
  if (format === "ton") return <AudioLines aria-hidden="true" />;
  if (art === "brief") return <Mail aria-hidden="true" />;
  return art === "sterbebild" ? <Image aria-hidden="true" /> : <FileText aria-hidden="true" />;
}
