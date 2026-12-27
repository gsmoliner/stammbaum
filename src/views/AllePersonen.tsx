import { useEffect, useId, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { nachAnfangsbuchstaben, nachnamen } from "@/model/uebersicht";
import { vulgonamen } from "@/model/vulgo";
import { useStand } from "@/stand/kontext";
import { useMerkzettel } from "@/stand/weg";

/** Alle Personen von A bis Z, auf Wunsch nur ein Nachname oder ein Hof. */
export function AllePersonen() {
  const id = useId();
  const { baum, zuletzt } = useStand();
  // Beim Zurückgehen dieselben wie vorher, sonst verschöbe sich die Liste und man stünde an einer anderen Stelle.
  const { lies, schreibe } = useMerkzettel<string[]>("zuletzt");
  const [gemerkt] = useState(() => lies() ?? zuletzt);
  useEffect(() => schreibe(gemerkt));
  const angesehen = gemerkt.flatMap((p) => baum.personen[p] ?? []);
  // In der Adresse, damit der Filter beim Zurückgehen von einer Person noch gesetzt ist.
  const [suche, setzeSuche] = useSearchParams();
  const personen = useMemo(() => Object.values(baum.personen), [baum.personen]);
  const namen = useMemo(() => nachnamen(personen), [personen]);
  const gesucht = suche.get("name") ?? "";
  const name = namen.some((n) => n.name === gesucht) ? gesucht : "";
  const hoefe = useMemo(() => vulgonamen(personen), [personen]);
  const gesuchterHof = suche.get("hof") ?? "";
  const hof = hoefe.some((h) => h.name === gesuchterHof) ? gesuchterHof : "";
  const abschnitte = useMemo(
    () => nachAnfangsbuchstaben(personen.filter((p) => (!name || p.nachname === name) && (!hof || p.vulgoname === hof))),
    [personen, name, hof],
  );
  // Immer nur eines von beiden: Beides zugleich ergäbe meist eine leere Liste.
  const filtere = (feld: "name" | "hof", wert: string) => setzeSuche(wert ? { [feld]: wert } : {}, { replace: true, preventScrollReset: true });
  const anzahl = abschnitte.reduce((n, a) => n + a.personen.length, 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4 kompakt:py-5">
      <h1 className="text-4xl font-semibold">Alle Personen</h1>
      {!name && !hof && angesehen.length > 0 && (
        <section aria-labelledby={`${id}-zuletzt`} className="mt-5 rounded-xl border bg-card p-4 shadow-sm kompakt:mt-4 kompakt:p-3">
          <h2 id={`${id}-zuletzt`} className="text-xl font-semibold">Zuletzt angesehen</h2>
          <ul className="-mx-2 mt-1 grid sm:grid-cols-2">
            {angesehen.map((p) => (
              <li key={p.id} className="min-w-0"><PersonenZeile person={p} /></li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 grid grid-cols-2 items-end gap-3 kompakt:mt-4 sm:flex sm:flex-wrap sm:gap-x-6">
        <div className={cn("grid min-w-0 gap-1.5 sm:w-80", !hoefe.length && "max-sm:col-span-2")}>
          <Label htmlFor={`${id}-name`}>Nachname</Label>
          <NativeSelect
            id={`${id}-name`}
            value={name}
            onChange={(e) => filtere("name", e.target.value)}
          >
            <NativeSelectOption value="">Alle Nachnamen</NativeSelectOption>
            {namen.map((n) => (
              <NativeSelectOption key={n.name} value={n.name}>{n.name} ({n.anzahl})</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {hoefe.length > 0 && (
          <div className="grid min-w-0 gap-1.5 sm:w-80">
            <Label htmlFor={`${id}-hof`}>Vulgoname (Hof)</Label>
            <NativeSelect id={`${id}-hof`} value={hof} onChange={(e) => filtere("hof", e.target.value)}>
              <NativeSelectOption value="">Alle Höfe</NativeSelectOption>
              {hoefe.map((h) => (
                <NativeSelectOption key={h.name} value={h.name}>{h.name} ({h.anzahl})</NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
        <p role="status" className="text-muted-foreground max-sm:col-span-2 sm:pb-2">{anzahl === 1 ? "1 Person" : `${anzahl} Personen`}</p>
      </div>

      {abschnitte.length > 1 && (
        <div role="group" aria-label="Zum Buchstaben springen" className="mt-4 flex flex-wrap gap-1 max-sm:mt-2">
          {abschnitte.map(({ buchstabe }) => (
            <Button
              key={buchstabe}
              variant="outline"
              size="icon"
              className="border-input bg-card"
              aria-label={buchstabe === "?" ? "Ohne Nachnamen" : buchstabe}
              // Kein Link auf „#…“: Den Teil der Adresse braucht die App für ihre Seiten.
              onClick={() => {
                const ziel = document.getElementById(`${id}-${buchstabe}`);
                ziel?.scrollIntoView();
                ziel?.focus({ preventScroll: true });
              }}
            >
              {buchstabe}
            </Button>
          ))}
        </div>
      )}

      {abschnitte.map(({ buchstabe, personen: liste }) => (
        <section key={buchstabe} aria-labelledby={`${id}-${buchstabe}`} className="mt-6">
          <h2 id={`${id}-${buchstabe}`} tabIndex={-1} className="scroll-mt-[calc(var(--kopfzeile)+0.5rem)] border-b pb-1 text-2xl font-semibold outline-none lg:scroll-mt-18">
            {buchstabe === "?" ? "Ohne Nachnamen" : buchstabe}
          </h2>
          <ul className="-mx-2 mt-2 grid sm:grid-cols-2">
            {liste.map((p) => (
              <li key={p.id} className="min-w-0"><PersonenZeile person={p} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
