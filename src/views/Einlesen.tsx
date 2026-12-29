import { useId, useState, type ChangeEvent } from "react";
import { HinweisListe } from "@/components/HinweisListe";
import { StammpersonWahl } from "@/components/StammpersonWahl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { importiereGedcom, KeinGedcom, type Hinweis, type Importergebnis } from "@/gedcom/import";
import { dekodiere } from "@/gedcom/zeilen";
import { NEUER_TITEL, titelVon } from "@/model/titel";
import type { Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { hobbyUebernahmen } from "@/model/hobby";
import { vulgoUebernahmen } from "@/model/vulgo";

interface Props {
  /** Bestehender Stammbaum, der dabei ersetzt würde. */
  bisher?: Stammbaum;
  onFertig: (baum: Stammbaum, hinweise: Hinweis[]) => void;
  onAbbrechen: () => void;
}

/** Datei wählen, Vorschau ansehen, erst dann übernehmen. Bis dahin ändert sich nichts. */
export function Einlesen({ bisher, onFertig, onAbbrechen }: Props) {
  const id = useId();
  const [ergebnis, setzeErgebnis] = useState<Importergebnis>();
  const [titel, setzeTitel] = useState(bisher ? titelVon(bisher) : NEUER_TITEL);
  const [stammpersonId, setzeStammpersonId] = useState<string>();
  const [fehler, setzeFehler] = useState("");
  const [nachfrage, setzeNachfrage] = useState(false);

  const waehle = async (e: ChangeEvent<HTMLInputElement>) => {
    const feld = e.target;
    const datei = feld.files?.[0];
    if (!datei) return;
    setzeFehler("");
    setzeErgebnis(undefined);
    try {
      const text = dekodiere(new Uint8Array(await datei.arrayBuffer()));
      const gelesen = importiereGedcom(text, { von: "import", zeit: new Date().toISOString() });
      if (Object.keys(gelesen.baum.personen).length) {
        setzeErgebnis(gelesen);
        setzeStammpersonId(startpersonId(gelesen.baum));
      } else setzeFehler("In dieser Datei stehen keine Personen.");
    } catch (grund) {
      setzeFehler(
        grund instanceof KeinGedcom
          ? "Diese Datei enthält keinen lesbaren Stammbaum. Bitte wähle die Datei mit der Endung „.ged“."
          : "Die Datei konnte nicht gelesen werden. Bitte versuche es noch einmal.",
      );
    }
    // Damit sich dieselbe Datei nach einer Korrektur erneut wählen lässt.
    feld.value = "";
  };

  const dokumente = Object.values(bisher?.medien ?? {}).filter((m) => m.dokument).length;

  const uebernimm = () => {
    if (!ergebnis) return;
    const { baum, hinweise } = ergebnis;
    onFertig({ ...baum, meta: { ...baum.meta, titel: titel.trim() || NEUER_TITEL, stammpersonId } }, hinweise);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Aus WinAhnen einlesen</h1>
      <p className="mt-3 text-lg">
        Wähle die Datei mit der Endung „.ged“. Du siehst zuerst eine Vorschau, übernommen wird noch nichts. Die Datei
        verlässt dein Gerät dabei nicht.
      </p>

      <div className="mt-6 grid gap-1.5">
        <Label htmlFor={`${id}-datei`}>Datei</Label>
        {/* Ohne „accept“: Handys kennen die Endung nicht und würden die Datei ausgrauen. */}
        <Input
          id={`${id}-datei`}
          type="file"
          onChange={(e) => void waehle(e)}
          aria-describedby={fehler ? `${id}-fehler` : undefined}
          className="h-14 bg-card py-2 file:mr-3 file:h-9 file:rounded-md file:bg-secondary file:px-3 file:text-base"
        />
        {fehler && <p id={`${id}-fehler`} role="alert" className="font-medium text-destructive">{fehler}</p>}
      </div>

      {ergebnis && <Vorschau ergebnis={ergebnis} />}

      {ergebnis && (
        <StammpersonWahl baum={ergebnis.baum} wert={stammpersonId} onWert={setzeStammpersonId} />
      )}

      {ergebnis && (
        <div className="mt-8 grid gap-1.5">
          <Label htmlFor={`${id}-titel`}>Name des Stammbaums</Label>
          <Input id={`${id}-titel`} value={titel} onChange={(e) => setzeTitel(e.target.value)} className="bg-card" />
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {ergebnis && (
          <Button size="lg" onClick={() => (bisher ? setzeNachfrage(true) : uebernimm())}>
            {Object.keys(ergebnis.baum.personen).length} Personen übernehmen
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={onAbbrechen}>Abbrechen</Button>
      </div>

      {bisher && (
        <AlertDialog open={nachfrage} onOpenChange={setzeNachfrage}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bisherigen Stammbaum ersetzen?</AlertDialogTitle>
              <AlertDialogDescription>
                „{titelVon(bisher)}“ mit {Object.keys(bisher.personen).length} Personen wird durch die eingelesene Datei
                ersetzt. Bis zur nächsten Änderung kannst du das rückgängig machen.
                {dokumente > 0 && ` Abgelegte Dokumente (${dokumente}) kennt die Datei nicht, sie stehen danach bei niemandem mehr.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={uebernimm}>Ersetzen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

function Vorschau({ ergebnis: { baum, hinweise } }: { ergebnis: Importergebnis }) {
  const personen = Object.values(baum.personen);
  const familien = Object.values(baum.familien);
  const vulgo = vulgoUebernahmen(baum).liste;
  const hobbys = hobbyUebernahmen(baum).liste;
  const zahlen = {
    Personen: personen.length,
    Familien: familien.length,
    Notizen: [...personen, ...familien].filter((x) => x.notiz).length,
    Fotoverweise: Object.keys(baum.medien).length,
  };
  return (
    <section aria-labelledby="vorschau" className="mt-8">
      <h2 id="vorschau" className="text-2xl font-semibold">Vorschau</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(zahlen).map(([name, zahl]) => (
          <div key={name} className="flex flex-col-reverse rounded-xl border bg-card p-4 shadow-sm">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-serif text-3xl font-semibold">{zahl}</dd>
          </div>
        ))}
      </dl>
      {zahlen.Fotoverweise > 0 && (
        <p className="mt-3 text-muted-foreground">Die Datei nennt nur die Namen der Fotos. Die Bilder selbst fügst du danach im Menü unter „Fotos hinzufügen“ hinzu.</p>
      )}
      {vulgo.length > 0 && (
        <p className="mt-3">
          {vulgo.length === 1 ? "Ein Vulgoname steht" : `${vulgo.length} Vulgonamen stehen`} in der Datei im Nachnamen, zum Beispiel „{vulgo[0]!.vorher}“. Sie kommen in ein eigenes Feld; danach siehst du eine
          Liste und kannst jeden zurücknehmen.
        </p>
      )}
      {hobbys.length > 0 && (
        <p className="mt-3">
          Bei {hobbys.length === 1 ? "einer Person" : `${hobbys.length} Personen`} steht ein Hobby beim Beruf. Es kommt in ein eigenes Feld; auf der Startseite kannst du das zurücknehmen.
        </p>
      )}
      {hinweise.length ? (
        <>
          <p className="mt-6 mb-3">
            {hinweise.length === 1 ? "Eine Stelle war" : `${hinweise.length} Stellen waren`} nicht eindeutig. Du findest
            sie nach dem Übernehmen unter „Prüfliste“ wieder und kannst sie in Ruhe durchgehen.
          </p>
          <HinweisListe baum={baum} hinweise={hinweise} />
        </>
      ) : (
        <p className="mt-6">Alles wurde eindeutig erkannt.</p>
      )}
    </section>
  );
}
