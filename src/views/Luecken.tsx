import { useMemo } from "react";
import { OffeneFragen } from "@/components/OffeneFragen";
import { HinweisListe } from "@/components/HinweisListe";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { elternVon, kurzName } from "@/model/abfragen";
import { legeZusammen, verknuepfe } from "@/model/bearbeiten";
import { dochZeigen, findeLuecken, passtSo } from "@/model/luecken";
import { rolleNeben } from "@/model/zusammengehoerig";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

/** Unstimmige und fehlende Angaben zum Durchgehen. */
export function Luecken() {
  const { baum, aendere } = useStand();
  const [ausgeblendete, setzeAusgeblendete] = useGemerkt("ausgeblendete", false);
  const [offen, passend] = useMemo(() => {
    const ignoriert = new Set(baum.ignorierteHinweise);
    const funde = findeLuecken(baum);
    return [funde.filter((f) => !ignoriert.has(f.schluessel)), funde.filter((f) => ignoriert.has(f.schluessel))];
  }, [baum]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Lücken und Fehler</h1>
      <OffeneFragen />
      {offen.length ? (
        <>
          <p className="mt-3 mb-6 text-lg">
            Hier fehlt etwas oder passt nicht zusammen. Stimmt eine Angabe trotzdem, tippe auf „Passt so“.
          </p>
          <HinweisListe
            baum={baum}
            hinweise={offen}
            knopf="Passt so"
            onErledigt={(f) => aendere("Hinweis ausgeblendet", (b, u) => passtSo(b, f.schluessel, u.zeit))}
            beheben={(f) => [
              ...(f.zusammenlegen ? [{ wort: "Zusammenlegen", tu: () => aendere("Paar zusammengelegt", (b, u) => legeZusammen(b, ...f.zusammenlegen!, u)) }] : []),
              ...(f.elternteil?.moegliche ?? []).flatMap((id) => {
                const [kind, neu] = [baum.personen[f.elternteil!.kindId], baum.personen[id]];
                const eingetragen = kind && elternVon(baum, kind)[0];
                if (!kind || !neu || !eingetragen) return [];
                return [{ wort: `Ja, ${kurzName(neu)}`, protokoll: "Zweiten Elternteil eintragen", tu: () => aendere(`${kurzName(neu)} bei ${kurzName(kind)} eingetragen`, (b, u) => verknuepfe(b, kind.id, b.personen[id]!, rolleNeben(eingetragen, neu), u)) }];
              }),
            ]}
          />
        </>
      ) : (
        <p className="mt-3 text-lg">Alles in Ordnung, es ist nichts offen.</p>
      )}
      {passend.length > 0 && (
        <>
          <div className="mt-6 flex min-h-11 items-center gap-2">
            <Switch id="ausgeblendete" checked={ausgeblendete} onCheckedChange={setzeAusgeblendete} />
            <Label htmlFor="ausgeblendete" className="flex min-h-11 items-center text-base">Ausgeblendete zeigen ({passend.length})</Label>
          </div>
          {ausgeblendete && (
            <HinweisListe baum={baum} hinweise={passend} knopf="Wieder zeigen" onErledigt={(f) => aendere("Hinweis wieder eingeblendet", (b, u) => dochZeigen(b, f.schluessel, u.zeit))} />
          )}
        </>
      )}
    </div>
  );
}
