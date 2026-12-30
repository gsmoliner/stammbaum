import { Pencil, Plus, Unlink } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { PersonenAngaben } from "@/components/PersonenZeile";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { elternVon, familienVon, kurzName, nachkommenIds, paarname, partnerIds } from "@/model/abfragen";
import { aendereFamilie, setzeElternart, setzeWeitereEltern, tauscheEltern, zweitePasstBesser } from "@/model/bearbeiten";
import { ELTERNARTEN, mitVorsilbe } from "@/model/elternart";
import type { Elternart, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface ArtwahlProps {
  id: string;
  /** „Vater“, „Mutter“ oder „Elternteil“. */
  wort: string;
  wert: Elternart | undefined;
  onWert: (art: Elternart | undefined) => void;
  /** Noch nichts gewählt: Dann steht „Bitte wählen“ da. */
  offen?: boolean;
  fehlerId?: string;
}

/** „leiblicher Vater“, „Adoptivvater“, „Stiefvater“ … */
export function Artwahl({ id, wort, wert, onWert, offen, fehlerId }: ArtwahlProps) {
  const leiblich = wort === "Mutter" ? "Leibliche Mutter" : `Leiblicher ${wort}`;
  return (
    <NativeSelect id={id} data-knopf="Verhältnis zum Kind" aria-invalid={!!fehlerId} aria-describedby={fehlerId} value={offen ? "offen" : (wert ?? "")} onChange={(e) => onWert((e.target.value || undefined) as Elternart | undefined)}>
      {offen && <NativeSelectOption value="offen" disabled>Bitte wählen</NativeSelectOption>}
      {ELTERNARTEN.map(({ wert: w }) => (
        <NativeSelectOption key={w} value={w}>{!w ? leiblich : w === "unbekannt" ? "Nicht bekannt, ob leiblich" : mitVorsilbe(wort, w)}</NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

const elternteil = (p: Person) => ({ m: "Vater", w: "Mutter", u: "Elternteil" })[p.geschlecht];

interface Props {
  personId: string;
  onZu: () => void;
  /** Jemand, der noch nicht als Elternteil in Frage kommt, für das zweite Elternpaar. */
  onNeu: (rolle: "vater" | "mutter") => void;
  /** Der falsche Elternteil ist eingetragen: weiter zum Umhängen. */
  onUmhaengen: (familieId: string) => void;
}

/** Leiblich, adoptiv, Stief- oder Pflegeeltern, und ein zweites Elternpaar. Nur einbinden, solange der Dialog offen sein soll. */
export function ElternBearbeiten({ personId, onZu, onNeu, onUmhaengen }: Props) {
  const person = useStand().baum.personen[personId];
  return person?.elternFamilieId ? <Formular person={person} onZu={onZu} onNeu={onNeu} onUmhaengen={onUmhaengen} /> : null;
}

function Formular({ person, onZu, onNeu, onUmhaengen }: { person: Person } & Omit<Props, "personId">) {
  const { baum, aendere } = useStand();
  const id = useId();
  const erste = person.elternFamilieId!;
  const bisher = person.weitereElternFamilieId;
  const [zweite, setzeZweite] = useState(bisher ?? "");
  const [imBaum, setzeImBaum] = useState(erste);
  const [arten, setzeArten] = useState<Record<string, Elternart | undefined>>(person.elternArt ?? {});

  const eltern = elternVon(baum, person);
  const von = (familieId: string) => partnerIds(baum.familien[familieId]!).flatMap((p) => baum.personen[p] ?? []);
  const nachkommen = nachkommenIds(baum, person.id);
  // Am häufigsten ist es ein Paar, das es schon gibt: die Mutter mit dem Stiefvater.
  const anderePaare = [...new Set(eltern.flatMap((e) => familienVon(baum, e)))].filter(
    (f) => f.id !== erste && partnerIds(f).length > 1 && !partnerIds(f).some((p) => p === person.id || nachkommen.has(p)),
  );
  const waehleZweite = (familieId: string) => {
    setzeZweite(familieId);
    if (!familieId) {
      setzeImBaum(erste);
      return;
    }
    // Wer mit einem Elternteil ein Paar ist, ist meist Stiefvater oder Stiefmutter; ändern lässt es sich gleich darunter.
    // Steht schon jemand als Stief- oder Pflegeelternteil da, kommen umgekehrt die leiblichen Eltern dazu.
    const ids = (familie: string) => von(familie).map((p) => p.id);
    if (zweitePasstBesser(arten, ids(erste), ids(familieId))) return setzeImBaum(familieId);
    const neue = von(familieId).filter((p) => !eltern.includes(p) && !(p.id in arten));
    setzeArten({ ...arten, ...Object.fromEntries(neue.map((p) => [p.id, "stief" as const])) });
  };

  const geaendert = zweite !== (bisher ?? "") || imBaum !== erste || JSON.stringify(arten) !== JSON.stringify(person.elternArt ?? {});
  const sichere = () => {
    if (!geaendert) return;
    aendere("Eltern geändert", (stand, urheber) => {
      let neu = stand;
      const alt = bisher && zweite !== bisher ? neu.familien[bisher] : undefined;
      if (alt) neu = aendereFamilie(neu, alt.id, { ereignisse: alt.ereignisse, notiz: alt.notiz, kinderIds: alt.kinderIds, entfernt: [person.id] }, urheber);
      if (zweite && zweite !== bisher) neu = setzeWeitereEltern(neu, person.id, zweite, {}, urheber);
      neu = setzeElternart(neu, person.id, arten, urheber);
      return zweite && imBaum === zweite ? tauscheEltern(neu, person.id, urheber) : neu;
    });
  };
  const speichere = (e: FormEvent) => {
    e.preventDefault();
    // Der Dialog liegt im React-Baum des Formulars „Bearbeiten“; dessen Speichern darf nicht mit auslösen.
    e.stopPropagation();
    sichere();
    onZu();
  };
  /** Das nächste Fenster ersetzt dieses; was hier schon gewählt ist, ginge sonst verloren. */
  const fuegeHinzu = (rolle: "vater" | "mutter") => {
    sichere();
    onNeu(rolle);
  };

  const auswahl = (p: Person) => (
    <li key={p.id} className="grid items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-2">
      <PersonenAngaben person={p} />
      <div>
        <Label htmlFor={`${id}-${p.id}`} className="sr-only">{kurzName(p)} ist</Label>
        <Artwahl id={`${id}-${p.id}`} wort={elternteil(p)} wert={arten[p.id]} onWert={(art) => setzeArten({ ...arten, [p.id]: art })} />
      </div>
    </li>
  );
  const weitere = zweite ? von(zweite).filter((p) => !eltern.includes(p)) : [];
  const platz = bisher && zweite === bisher && von(bisher).length < 2 ? von(bisher)[0] : undefined;
  const neueRollen = !zweite ? (["vater", "mutter"] as const) : platz ? ([platz.geschlecht === "m" ? "mutter" : "vater"] as const) : [];

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogTitle>Eltern von {kurzName(person)}</DialogTitle>
        <DialogDescription>Leiblich, adoptiv, Stief- oder Pflegeeltern, für jeden Elternteil einzeln.</DialogDescription>
        <form onSubmit={speichere} noValidate data-geaendert={geaendert ? "" : undefined} className="grid gap-5">
          <div>
            <ul className="divide-y">{eltern.map(auswahl)}</ul>
            <p className="flex flex-wrap items-center gap-x-1 border-t pt-1">
              Falscher Elternteil eingetragen?
              <Button type="button" variant="ghost" className="px-2 text-primary" onClick={() => { sichere(); onUmhaengen(erste); }}><Pencil aria-hidden="true" />Eltern ändern</Button>
            </p>
          </div>

          <section aria-labelledby={`${id}-weitere`}>
            <h3 id={`${id}-weitere`} className="font-serif text-lg font-semibold">Weitere Eltern</h3>
            {weitere.length > 0 && <ul className="divide-y">{weitere.map(auswahl)}</ul>}
            {!zweite && <p className="text-muted-foreground">Etwa die leiblichen Eltern neben den Adoptiveltern, oder ein Stiefvater.</p>}
            {!zweite && anderePaare.length > 0 && (
              <div className="mt-2 grid gap-1.5">
                <Label htmlFor={`${id}-paar`}>Schon eingetragenes Paar</Label>
                <NativeSelect id={`${id}-paar`} value="" onChange={(e) => waehleZweite(e.target.value)}>
                  <NativeSelectOption value="">Bitte wählen</NativeSelectOption>
                  {anderePaare.map((f) => <NativeSelectOption key={f.id} value={f.id}>{paarname(baum, f.id)}</NativeSelectOption>)}
                </NativeSelect>
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
              {neueRollen.map((rolle) => (
                <Button key={rolle} type="button" variant="outline" className="border-dashed border-input bg-card" onClick={() => fuegeHinzu(rolle)}>
                  <Plus aria-hidden="true" />{rolle === "vater" ? "Weiterer Vater" : "Weitere Mutter"}
                </Button>
              ))}
              {zweite && (
                <Button type="button" variant="ghost" className="px-2" onClick={() => waehleZweite("")}><Unlink aria-hidden="true" />Weitere Eltern lösen</Button>
              )}
            </div>
          </section>

          {zweite && (
            <fieldset className="grid gap-1">
              <legend className="mb-1 font-serif text-lg font-semibold">Wer steht im Baum?</legend>
              {[erste, zweite].map((familieId) => (
                <label key={familieId} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="radio" name={`${id}-baum`} className="size-5 shrink-0 accent-primary" checked={imBaum === familieId} onChange={() => setzeImBaum(familieId)} />
                  {paarname(baum, familieId) || "Eltern nicht bekannt"}
                </label>
              ))}
              <p className="text-muted-foreground">Die anderen stehen auf der Personenseite. Im Baum sind sie dabei, solange „Stief-, Adoptiv- und Pflegeeltern zeigen“ eingeschaltet ist.</p>
            </fieldset>
          )}

          <FensterKnoepfe wort="Speichern" onAbbrechen={onZu} />
        </form>
      </DialogContent>
    </Dialog>
  );
}
