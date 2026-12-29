import { Undo2 } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { kurzName } from "@/model/abfragen";
import { nimmVulgoZurueck, vulgoUebernahmen } from "@/model/vulgo";
import { useStand } from "@/stand/kontext";

/** Was beim Umstellen auf das eigene Feld geändert wurde; jede Zeile lässt sich zurücknehmen. */
export function Vulgonamen() {
  const { baum, aendere } = useStand();
  const { liste } = vulgoUebernahmen(baum);
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Vulgonamen</h1>
      {liste.length ? (
        <>
          <p className="mt-3 text-lg">
            Bei {liste.length === 1 ? "einer Person" : `${liste.length} Personen`} stand der Hofname im Nachnamen, zum Beispiel „{liste[0]!.vorher}“. Er
            hat jetzt ein eigenes Feld. Notizen und alles andere sind unverändert. Stimmt etwas nicht, nimm es hier zurück oder berichtige es
            unter „Bearbeiten“.
          </p>
          <ul className="mt-6 divide-y rounded-xl border bg-card px-4 shadow-sm">
            {liste.map((u) => (
              <li key={u.person.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <div className="min-w-0 flex-1 basis-72 leading-snug wrap-break-word">
                  <Link to={`/person/${u.person.id}`} className="flex min-h-11 items-center font-serif text-lg font-semibold underline-offset-4 hover:underline">
                    {kurzName(u.person)}
                  </Link>
                  <p className="pb-1 text-muted-foreground">
                    {u.stand === "uebernommen" ? `Nachname: ${u.person.nachname || "leer"} · Vulgoname: ${u.person.vulgoname}`
                      : u.stand === "zurueckgenommen" ? "Zurückgenommen, steht wieder im Nachnamen"
                      : `Seither geändert, vorher „${u.vorher}“`}
                  </p>
                </div>
                {u.stand === "uebernommen" && (
                  <Button
                    variant="outline"
                    aria-label={`Zurücknehmen bei ${kurzName(u.person)}`}
                    onClick={() => aendere(`Vulgoname bei ${kurzName(u.person)} zurückgenommen`, (stand, urheber) => nimmVulgoZurueck(stand, u, urheber))}
                  >
                    <Undo2 aria-hidden="true" />Zurücknehmen
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-lg">Hier steht, welche Hofnamen die App aus dem Nachnamen in das eigene Feld übernommen hat. Es ist keiner dabei.</p>
      )}
    </div>
  );
}
