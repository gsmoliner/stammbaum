import { Trash2, X } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { DatumFeld } from "@/components/DatumFeld";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { leseDatum } from "@/model/datum";
import { alleHoefe, entferneBesitzer, nameAmHof, speichereBesitzer, speichereHof, UEBERGABEN, type Abschnitt, type Hofansicht } from "@/model/hoefe";
import type { Besitzer } from "@/model/typen";
import { ohneVlg } from "@/model/vulgo";
import { useStand } from "@/stand/kontext";

function Feld({ id, beschriftung, hinweis, children }: { id: string; beschriftung: string; hinweis?: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>{beschriftung}</Label>
      {children}
      {hinweis && <p id={`${id}-hinweis`} className="leading-snug text-muted-foreground">{hinweis}</p>}
    </div>
  );
}

/** Wer den Hof wann hatte: ein Vorschlag, etwas Eingetragenes oder etwas Neues. */
export function BesitzerDialog({ hof, abschnitt, vorlage, onZu, onFertig }: { hof: string; abschnitt?: Abschnitt; vorlage: Besitzer; onZu: () => void; onFertig: (schluessel?: string) => void }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const [personId, setzePersonId] = useState(vorlage.personId);
  const [name, setzeName] = useState(vorlage.personId ? "" : vorlage.name);
  const [von, setzeVon] = useState(vorlage.von?.text ?? "");
  const [bis, setzeBis] = useState(vorlage.bis?.text ?? "");
  const [wie, setzeWie] = useState(vorlage.wie ?? "");
  const [quelle, setzeQuelle] = useState(vorlage.quelle ?? "");
  const [vermutet, setzeVermutet] = useState(!!vorlage.vermutet);
  const [fehler, setzeFehler] = useState("");
  const person = personId ? baum.personen[personId] : undefined;

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    if (!person && !name.trim()) return setzeFehler("Bitte eine Person wählen oder einen Namen eingeben.");
    const [ab, ende] = [leseDatum(von), leseDatum(bis)];
    if (ab?.von && ende?.von && (ende.bis ?? ende.von).j < ab.von.j) return setzeFehler("„Bis“ liegt vor „Von“. Bitte die Jahre prüfen.");
    const neu: Besitzer = {
      id: vorlage.id,
      ...(person && { personId: person.id }),
      name: person ? nameAmHof(person) : name.trim(),
      ...(ab && { von: ab }),
      ...(ende && { bis: ende }),
      ...(wie.trim() && { wie: wie.trim() }),
      ...(quelle.trim() && { quelle: quelle.trim() }),
      ...(vermutet && { vermutet: true as const }),
    };
    aendere(`Hof ${hof} geändert`, (stand, urheber) => speichereBesitzer(stand, hof, neu, urheber));
    onFertig(neu.id);
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="pr-10">Wer hatte den Hof {hof}?</DialogTitle>
        <DialogDescription>Was du nicht weißt, lass einfach frei.</DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={personId !== vorlage.personId ? "" : undefined} className="grid gap-5">
          {fehler && <p role="alert" className="text-destructive">{fehler}</p>}
          <div className="grid gap-1.5">
            {person ? (
              <>
                <p className="font-medium">Person</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-40 flex-1 font-serif text-lg font-semibold">{nameAmHof(person)}</span>
                  <Personenwahl onWahl={(p) => setzePersonId(p.id)} />
                  <Button type="button" variant="ghost" onClick={() => setzePersonId(undefined)}><X aria-hidden="true" />Nicht im Stammbaum</Button>
                </div>
              </>
            ) : (
              <Feld id={`${id}-name`} beschriftung="Name" hinweis="Für Leute, die nicht im Stammbaum stehen. Sonst wähle die Person aus.">
                <div className="flex flex-wrap gap-2">
                  <Input id={`${id}-name`} aria-describedby={`${id}-name-hinweis`} className="min-w-40 flex-1" value={name} onChange={(e) => setzeName(e.target.value)} autoComplete="off" />
                  <Personenwahl text="Person wählen" onWahl={(p) => setzePersonId(p.id)} />
                </div>
              </Feld>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DatumFeld beschriftung="Von" wert={von} onWert={setzeVon} />
            <DatumFeld beschriftung="Bis" wert={bis} onWert={setzeBis} />
          </div>
          <Feld id={`${id}-wie`} beschriftung="Wie übernommen?" hinweis="Zum Beispiel: an den Sohn, geerbt, gekauft, versteigert">
            <Input id={`${id}-wie`} aria-describedby={`${id}-wie-hinweis`} list={`${id}-uebergaben`} value={wie} onChange={(e) => setzeWie(e.target.value)} autoComplete="off" />
            <datalist id={`${id}-uebergaben`}>{UEBERGABEN.map((u) => <option key={u} value={u} />)}</datalist>
          </Feld>
          <Feld id={`${id}-quelle`} beschriftung="Quelle" hinweis="Woher weißt du es? Zum Beispiel: Grundbuch, Lebensgeschichte, erzählt von …">
            <Input id={`${id}-quelle`} aria-describedby={`${id}-quelle-hinweis`} value={quelle} onChange={(e) => setzeQuelle(e.target.value)} autoComplete="off" />
          </Feld>
          <Feld id={`${id}-sicher`} beschriftung="Wie sicher?" hinweis="Vermutetes bleibt gestrichelt.">
            <NativeSelect id={`${id}-sicher`} aria-describedby={`${id}-sicher-hinweis`} value={vermutet ? "vermutet" : "bestaetigt"} onChange={(e) => setzeVermutet(e.target.value === "vermutet")}>
              <NativeSelectOption value="bestaetigt">Bestätigt</NativeSelectOption>
              <NativeSelectOption value="vermutet">Vermutet</NativeSelectOption>
            </NativeSelect>
          </Feld>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg">Speichern</Button>
            <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
            {abschnitt && abschnitt.stand !== "offen" && (
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="text-destructive hover:text-destructive sm:ml-auto"
                onClick={() => {
                  aendere(`${abschnitt.name} vom Hof ${hof} entfernt`, (stand, urheber) => entferneBesitzer(stand, hof, abschnitt, urheber));
                  onFertig();
                }}
              >
                <Trash2 aria-hidden="true" />Gehört nicht hierher
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Name, Lage, Art, Besitz und Geschichte des Hofs. */
export function HofDialog({ ansicht: { name: hof, hof: alt, lage: geschaetzt }, onZu, onFertig }: { ansicht: Hofansicht; onZu: () => void; onFertig: (name: string) => void }) {
  const { baum, aendere } = useStand();
  const id = useId();
  const [form, setzeForm] = useState({ name: hof, lage: alt?.lage ?? geschaetzt ?? "", art: alt?.art ?? "", besitz: alt?.besitz ?? "", notiz: alt?.notiz ?? "" });
  const [fehler, setzeFehler] = useState("");
  const setze = (feld: keyof typeof form) => (e: { target: { value: string } }) => setzeForm((f) => ({ ...f, [feld]: e.target.value }));
  const leute = Object.values(baum.personen).filter((p) => p.vulgoname === hof).length;

  const speichere = (e: FormEvent) => {
    e.preventDefault();
    const name = ohneVlg(form.name);
    if (!name) return setzeFehler("Bitte einen Hofnamen eingeben.");
    if (name !== hof && alleHoefe(baum).some((h) => h.name === name)) return setzeFehler(`Einen Hof „${name}“ gibt es schon.`);
    const text = (t: string) => t.trim() || undefined;
    aendere(name === hof ? `Hof ${hof} geändert` : `Hof ${hof} heißt jetzt ${name}`, (stand, urheber) =>
      speichereHof(stand, hof, { name, lage: text(form.lage), art: text(form.art), besitz: text(form.besitz), notiz: text(form.notiz) }, urheber),
    );
    onFertig(name);
  };

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="pr-10">Hof {hof} bearbeiten</DialogTitle>
        <DialogDescription>Gäste sehen die Höfe nicht.</DialogDescription>
        <form onSubmit={speichere} noValidate className="grid gap-5">
          {fehler && <p role="alert" className="text-destructive">{fehler}</p>}
          <Feld id={`${id}-name`} beschriftung="Hofname" hinweis={leute ? `Ändert den Vulgonamen auch bei ${leute === 1 ? "der Person" : `den ${leute} Personen`} vom Hof.` : undefined}>
            <Input id={`${id}-name`} aria-describedby={leute ? `${id}-name-hinweis` : undefined} value={form.name} onChange={setze("name")} autoComplete="off" />
          </Feld>
          <div className="grid gap-4 sm:grid-cols-2">
            <Feld id={`${id}-lage`} beschriftung="Lage" hinweis="Zum Beispiel: Musterdorf 12">
              <Input id={`${id}-lage`} aria-describedby={`${id}-lage-hinweis`} value={form.lage} onChange={setze("lage")} autoComplete="off" />
            </Feld>
            <Feld id={`${id}-art`} beschriftung="Art" hinweis="Zum Beispiel: Hube, Keusche">
              <Input id={`${id}-art`} aria-describedby={`${id}-art-hinweis`} value={form.art} onChange={setze("art")} autoComplete="off" />
            </Feld>
          </div>
          <Feld id={`${id}-besitz`} beschriftung="Besitz" hinweis="Frei zum Schreiben: Größe, Grundstücke, Wert">
            <Textarea id={`${id}-besitz`} aria-describedby={`${id}-besitz-hinweis`} value={form.besitz} onChange={setze("besitz")} />
          </Feld>
          <Feld id={`${id}-notiz`} beschriftung="Geschichte und Notizen">
            <Textarea id={`${id}-notiz`} value={form.notiz} onChange={setze("notiz")} />
          </Feld>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg">Speichern</Button>
            <Button type="button" size="lg" variant="outline" onClick={onZu}>Abbrechen</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
