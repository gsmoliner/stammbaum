import { useId, useState, type ChangeEvent } from "react";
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
import { KeineSicherung, legeDateienAb, liesSicherung, type Sicherungsinhalt } from "@/lib/zurueckspielen";
import { titelVon } from "@/model/titel";
import type { Medium, Stammbaum } from "@/model/typen";
import { Unlesbar } from "@/speicher/ablage";
import type { Fotos } from "@/speicher/fotos";

interface Props {
  /** Bestehender Stammbaum, der dabei ersetzt würde. */
  bisher?: Stammbaum;
  fotos: Fotos;
  /** Sichert den jetzigen Stand in Google Drive; fehlt ohne Verbindung. */
  sichereVorher?: () => Promise<void>;
  onFertig: (baum: Stammbaum) => void;
  onAbbrechen: () => void;
}

const nenne = (medien: Medium[]) =>
  `${medien.slice(0, 5).map((m) => m.titel ?? m.dateiname).join(", ")}${medien.length > 5 ? " …" : ""}`;

/** Gegenstück zu „Alles herunterladen“: Stammbaum, Fotos und Dokumente aus einer ZIP-Datei, erst nach einer Vorschau. */
export function SicherungZurueckspielen({ bisher, fotos, sichereVorher, onFertig, onAbbrechen }: Props) {
  const id = useId();
  const [inhalt, setzeInhalt] = useState<Sicherungsinhalt>();
  const [fehler, setzeFehler] = useState("");
  const [fortschritt, setzeFortschritt] = useState("");
  const [nachfrage, setzeNachfrage] = useState(false);
  /** Schon abgelegt, aber einzelne Dateien waren beschädigt: Das soll niemand übersehen. */
  const [unlesbar, setzeUnlesbar] = useState<Medium[]>([]);

  const waehle = async (e: ChangeEvent<HTMLInputElement>) => {
    const feld = e.target;
    const datei = feld.files?.[0];
    if (!datei) return;
    setzeFehler("");
    setzeInhalt(undefined);
    setzeUnlesbar([]);
    try {
      setzeInhalt(await liesSicherung(datei));
    } catch (grund) {
      setzeFehler(
        grund instanceof KeineSicherung ? "Das ist keine Sicherung dieser App. Bitte wähle die ZIP-Datei aus „Alles herunterladen“, ohne sie zu entpacken."
        : grund instanceof Unlesbar ? "Diese Sicherung stammt aus einer neueren Fassung der App. Bitte lade die Seite neu und versuche es noch einmal."
        : "Die Datei ist beschädigt und lässt sich nicht lesen. Bitte nimm eine andere Sicherung.",
      );
    }
    feld.value = "";
  };

  const spieleZurueck = async () => {
    if (!inhalt) return;
    setzeFehler("");
    setzeFortschritt("Bitte warten …");
    let text = "Der jetzige Stand ließ sich nicht sichern. Es wurde nichts verändert. Bitte versuche es noch einmal.";
    try {
      await sichereVorher?.();
      text = "Die Fotos ließen sich nicht speichern. Vielleicht ist der Speicher dieses Browsers voll. Der Stammbaum wurde nicht verändert.";
      const nicht = await legeDateienAb(inhalt, fotos, (n) => setzeFortschritt(`Fotos und Dokumente: ${n} von ${inhalt.dateien.length}`));
      if (nicht.length) setzeUnlesbar(nicht);
      else onFertig(inhalt.baum);
    } catch {
      setzeFehler(text);
    }
    setzeFortschritt("");
  };

  const personen = Object.keys(inhalt?.baum.personen ?? {}).length;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Sicherung zurückspielen</h1>
      <p className="mt-3 text-lg">
        Wähle die ZIP-Datei aus „Alles herunterladen“, ohne sie zu entpacken. Du siehst zuerst, was darin ist, übernommen
        wird noch nichts.
      </p>

      <div className="mt-6 grid gap-1.5">
        <Label htmlFor={`${id}-datei`}>Datei</Label>
        <Input
          id={`${id}-datei`}
          type="file"
          disabled={!!fortschritt}
          onChange={(e) => void waehle(e)}
          aria-describedby={fehler ? `${id}-fehler` : undefined}
          className="h-14 bg-card py-2 file:mr-3 file:h-9 file:rounded-md file:bg-secondary file:px-3 file:text-base"
        />
        {fehler && <p id={`${id}-fehler`} role="alert" className="font-medium text-destructive">{fehler}</p>}
      </div>

      {inhalt && <Vorschau inhalt={inhalt} />}
      {unlesbar.length > 0 && (
        <p role="alert" className="mt-6 font-medium text-destructive">
          {unlesbar.length === 1 ? "1 Datei ist" : `${unlesbar.length} Dateien sind`} beschädigt: {nenne(unlesbar)}. Alles
          andere lässt sich übernehmen.
        </p>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {inhalt && (
          <Button
            size="lg"
            disabled={!!fortschritt}
            onClick={() => (unlesbar.length ? onFertig(inhalt.baum) : bisher ? setzeNachfrage(true) : void spieleZurueck())}
          >
            {fortschritt || (unlesbar.length ? "Trotzdem übernehmen" : `${personen} Personen zurückspielen`)}
          </Button>
        )}
        <Button size="lg" variant="outline" disabled={!!fortschritt} onClick={onAbbrechen}>Abbrechen</Button>
      </div>

      {bisher && (
        <AlertDialog open={nachfrage} onOpenChange={setzeNachfrage}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bisherigen Stammbaum ersetzen?</AlertDialogTitle>
              <AlertDialogDescription>
                „{titelVon(bisher)}“ mit {Object.keys(bisher.personen).length} Personen wird durch die Sicherung ersetzt. Was
                du seither geändert hast, ist dann nicht mehr dabei.{" "}
                {sichereVorher ? "Der jetzige Stand wird vorher in Google Drive gesichert." : "Bis zur nächsten Änderung kannst du das rückgängig machen."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => void spieleZurueck()}>Ersetzen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

function Vorschau({ inhalt: { baum, dateien, fehlt } }: { inhalt: Sicherungsinhalt }) {
  const zahlen = {
    Personen: Object.keys(baum.personen).length,
    Familien: Object.keys(baum.familien).length,
    Fotos: dateien.filter((d) => !d.medium.dokument).length,
    Dokumente: dateien.filter((d) => d.medium.dokument).length,
  };
  return (
    <section aria-labelledby="vorschau" className="mt-8">
      <h2 id="vorschau" className="text-2xl font-semibold">{titelVon(baum)}</h2>
      <p className="mt-1 text-muted-foreground">
        Stand vom {new Date(baum.meta.geaendert).toLocaleDateString("de-AT", { day: "numeric", month: "long", year: "numeric" })}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(zahlen).map(([name, zahl]) => (
          <div key={name} className="flex flex-col-reverse rounded-xl border bg-card p-4 shadow-sm">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-serif text-3xl font-semibold">{zahl}</dd>
          </div>
        ))}
      </dl>
      {fehlt.length > 0 && (
        <p className="mt-3">
          Ohne Datei in dieser Sicherung: {nenne(fehlt)}. {fehlt.length === 1 ? "Der Eintrag bleibt" : "Die Einträge bleiben"} im
          Stammbaum stehen.
        </p>
      )}
    </section>
  );
}
