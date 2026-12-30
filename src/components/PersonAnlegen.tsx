import { useState } from "react";
import { useNavigate } from "react-router";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { PersonenSuche } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { kurzName } from "@/model/abfragen";
import { fehlendeEltern } from "@/model/bearbeiten";
import type { Person } from "@/model/typen";
import { geschwisterBezug } from "@/model/zusammengehoerig";
import { useStand } from "@/stand/kontext";

/** „Person hinzufügen“ ohne Ausgangsperson: Zuerst fragen, zu wem sie gehört, sonst stünde sie im Stammbaum nirgends. */
export function PersonAnlegen({ onZu, name, onFertig }: { onZu: () => void; /** Schon eingetippt, etwa in der Suche. */ name?: string; /** Sonst geht es zur neuen Person. */ onFertig?: (person: Person) => void }) {
  const { baum } = useStand();
  const navigiere = useNavigate();
  const [bei, setzeBei] = useState<Person>();
  const [bezug, setzeBezug] = useState<Bezug | "ohne">();
  if (bezug || !Object.keys(baum.personen).length) {
    return <PersonHinzufuegen bezug={bezug === "ohne" ? undefined : bezug} name={name} onZu={onZu} onFertig={onFertig ?? ((p) => void navigiere(`/person/${p.id}`))} />;
  }
  const rollen: [string, Bezug][] = bei
    ? [
        ...fehlendeEltern(baum, bei).map((art): [string, Bezug] => [art === "vater" ? "Vater" : "Mutter", { person: bei, art }]),
        ["Partner/in", { person: bei, art: "partner" }],
        ["Kind", { person: bei, art: "kind" }],
        ...(bei.elternNichtHier ? [] : [["Geschwister", geschwisterBezug(baum, bei)] satisfies [string, Bezug]]),
      ]
    : [];
  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="top-4 translate-y-0 sm:top-[12dvh] sm:max-w-xl">
        <DialogTitle>{bei ? `Wer kommt bei ${kurzName(bei)} dazu?` : name ? `Zu wem gehört „${name}“?` : "Zu wem gehört die neue Person?"}</DialogTitle>
        <DialogDescription>{bei ? name ? "Die Angaben ergänzt du gleich danach." : "Den Namen trägst du gleich danach ein." : "Such jemanden, der mit ihr verwandt oder ein Paar ist."}</DialogDescription>
        {bei ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PersonenAngaben person={bei} />
              <Button variant="ghost" onClick={() => setzeBei(undefined)}>Andere Person wählen</Button>
            </div>
            <div role="group" aria-label="Wer kommt dazu?" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {rollen.map(([wort, ziel]) => (
                <Button key={wort} size="lg" variant="outline" className="border-input bg-card" onClick={() => setzeBezug(ziel)}>{wort}</Button>
              ))}
            </div>
          </>
        ) : (
          <>
            <PersonenSuche autoFocus onWahl={setzeBei} />
            <Button variant="ghost" className="justify-self-start px-2 font-normal text-muted-foreground underline underline-offset-4" onClick={() => setzeBezug("ohne")}>Ohne Verbindung hinzufügen</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
