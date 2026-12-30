import { useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ladeAlsDatei } from "@/lib/ausgabe";
import type { Stammbaum } from "@/model/typen";
import type { Streitfall, Wahl } from "@/model/zusammenfuehren";

interface Props {
  streit: Streitfall[];
  baum: Stammbaum;
  /** Die andere Fassung kommt aus einem zweiten Fenster dieses Browsers, nicht aus Google Drive. */
  fenster?: boolean;
  onFertig: (wahl: Wahl) => void;
}

const SEITEN = [
  { seite: "hier", titel: "Von diesem Gerät", alle: "Überall von diesem Gerät" },
  { seite: "dort", titel: "Aus Google Drive", alle: "Überall aus Google Drive" },
] as const;
const FENSTER = [
  { seite: "hier", titel: "Aus diesem Fenster", alle: "Überall aus diesem Fenster" },
  { seite: "dort", titel: "Aus dem anderen Fenster", alle: "Überall aus dem anderen Fenster" },
] as const;

/** Dieselbe Angabe wurde an zwei Geräten oder in zwei Fenstern verschieden geändert: beide Fassungen zeigen und wählen lassen. */
export function StreitDialog({ streit, baum, fenster, onFertig }: Props) {
  const seiten = fenster ? FENSTER : SEITEN;
  const [wahl, setzeWahl] = useState<Wahl>({});
  const offen = streit.filter((f) => !wahl[f.schluessel]).length;
  return (
    <AlertDialog open>
      <AlertDialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Was soll gelten?</AlertDialogTitle>
          <AlertDialogDescription>
            {streit.length === 1 ? "Diese Angabe wurde" : `Diese ${streit.length} Angaben wurden`} {fenster ? "in zwei Fenstern" : "an zwei Geräten"} verschieden geändert. Alles andere führt
            die App von selbst zusammen. Überschrieben wurde nichts. Die Datei zum Sichern enthält keine Fotos und Dokumente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {streit.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {seiten.map(({ seite, alle }) => (
              <Button key={seite} variant="outline" onClick={() => setzeWahl(Object.fromEntries(streit.map((f) => [f.schluessel, seite])))}>{alle}</Button>
            ))}
          </div>
        )}
        <ul className="grid gap-5">
          {streit.map((f) => (
            <li key={f.schluessel}>
              <fieldset>
                <legend className="mb-2 text-lg font-semibold">{f.wer} · {f.was}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {seiten.map(({ seite, titel }) => (
                    <label
                      key={seite}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border-2 border-input p-3 leading-snug has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring"
                    >
                      <input
                        type="radio"
                        name={f.schluessel}
                        className="mt-0.5 size-5 shrink-0 accent-primary"
                        checked={wahl[f.schluessel] === seite}
                        onChange={() => setzeWahl({ ...wahl, [f.schluessel]: seite })}
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold">{titel}</span>
                        <span className="block max-h-48 overflow-y-auto whitespace-pre-line wrap-break-word">{f[seite]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => ladeAlsDatei(baum)}>Vorher als Datei sichern</Button>
          <Button disabled={offen > 0} onClick={() => onFertig(wahl)}>{offen > 0 ? `Noch ${offen} offen` : "Übernehmen"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
