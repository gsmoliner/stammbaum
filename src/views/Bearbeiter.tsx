import { Send, UserMinus } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Kasten } from "@/components/Kasten";
import { NachrichtTeilen } from "@/components/NachrichtTeilen";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DriveFehler } from "@/drive/anmeldung";
import type { Bearbeiter as Eingeladen } from "@/drive/bearbeiter";
import { useStand, type DriveZugang } from "@/stand/kontext";

/** Jemanden einladen, der denselben Stammbaum mit dem eigenen Google-Konto bearbeitet. */
export function Bearbeiter() {
  const { drive, beispiel } = useStand();
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Gemeinsam bearbeiten</h1>
      <p className="mt-2 text-lg">Wer eingeladen ist, sieht den ganzen Stammbaum samt allen Angaben zu Lebenden und kann alles ändern. Zum bloßen Ansehen gibt es den Familien-Link.</p>
      {drive?.geteiltVon ? (
        <Kasten titel="Nur der Eigentümer kann einladen"><p>Dieser Stammbaum gehört {drive.geteiltVon}.</p></Kasten>
      ) : drive && verbunden ? (
        <Verwaltung zugang={drive.bearbeiter} />
      ) : (
        <Kasten titel="Zuerst mit Google verbinden">
          <p>{beispiel ? "Im Beispiel lässt sich niemand einladen." : "Der gemeinsame Stammbaum liegt in deinem Google Drive."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </Kasten>
      )}
    </div>
  );
}

const NICHT_ERREICHBAR = "Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.";

function Verwaltung({ zugang }: { zugang: DriveZugang["bearbeiter"] }) {
  const id = useId();
  const [liste, setzeListe] = useState<Eingeladen[]>();
  const [adresse, setzeAdresse] = useState("");
  const [email, setzeEmail] = useState("");
  const [frisch, setzeFrisch] = useState("");
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [weg, setzeWeg] = useState<Eingeladen>();

  // Nur einmal laden; `zugang` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState(zugang);
  useEffect(() => {
    void (async () => {
      try {
        const [da, dateien] = await Promise.all([anfang.lade(), anfang.dateien()]);
        setzeAdresse(`${window.location.origin}${import.meta.env.BASE_URL}#/gemeinsam/${dateien.join(".")}`);
        setzeListe(da);
      } catch {
        setzeFehler("Das geht gerade nicht. Warte bitte, bis alles in Google Drive gesichert ist, und öffne die Seite dann noch einmal.");
      }
    })();
  }, [anfang]);

  const tu = async (arbeit: () => Promise<void>) => {
    setzeWartet(true);
    setzeFehler("");
    try {
      await arbeit();
      setzeListe(await zugang.lade());
    } catch (e) {
      setzeFehler(e instanceof DriveFehler && e.status === 400 ? "Diese Adresse nimmt Google nicht an. Ist es wirklich die Adresse eines Google-Kontos?" : NICHT_ERREICHBAR);
    }
    setzeWartet(false);
  };
  const ladeEin = (e: FormEvent) => {
    e.preventDefault();
    const wen = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(wen)) return setzeFehler("Bitte gib die ganze E-Mail-Adresse ein.");
    void tu(async () => {
      await zugang.ladeEin(wen);
      setzeFrisch(wen);
      setzeEmail("");
    });
  };

  if (!liste) return <p role="status" className="mt-8 text-muted-foreground">{fehler || "Wird geladen …"}</p>;
  return (
    <>
      <Kasten titel="Jemanden einladen">
        <form onSubmit={ladeEin} noValidate>
          <Label htmlFor={`${id}-email`} className="text-base">E-Mail-Adresse des Google-Kontos</Label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <Input id={`${id}-email`} type="email" autoComplete="off" className="min-w-[min(14rem,100%)] flex-1" value={email} onChange={(e) => setzeEmail(e.target.value)} />
            <Button type="submit" disabled={wartet}><Send aria-hidden="true" />{wartet ? "Bitte warten …" : "Einladen"}</Button>
          </div>
        </form>
        <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{fehler}</p>
        <p className="mt-2 text-muted-foreground">Solange die App bei Google im Testbetrieb läuft, muss der Verwalter diese Adresse dort zuerst als Testnutzer eintragen.</p>
      </Kasten>
      {(frisch || liste.length > 0) && (
        <section aria-label="Link schicken" className="mt-6 rounded-xl border-2 border-primary bg-card p-5 shadow-sm kompakt:p-4">
          <h2 className="text-2xl font-semibold">{frisch ? "Eingeladen. Schick jetzt noch den Link" : "Link für Eingeladene"}</h2>
          <p className="mt-1 mb-3">{frisch && `${frisch} meldet sich damit an und wählt die Dateien einmal aus. `}Der Link gilt nur für eingeladene Google-Konten.</p>
          <NachrichtTeilen adresse={adresse} empfaenger={frisch} text="Hallo, hier kannst du unseren Stammbaum mit mir bearbeiten. Melde dich mit dem Google-Konto an, das ich eingeladen habe:" />
        </section>
      )}
      <Kasten titel="Wer mitarbeitet">
        {liste.length ? (
          <ul className="divide-y">
            {liste.map((b) => (
              <li key={b.email} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 wrap-anywhere"><span className="block font-semibold">{b.name ?? b.email}</span>{b.name && <span className="block text-muted-foreground">{b.email}</span>}</span>
                <Button variant="outline" disabled={wartet} aria-label={`${b.name ?? b.email} ausladen`} onClick={() => setzeWeg(b)}><UserMinus aria-hidden="true" />Ausladen</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Noch niemand außer dir.</p>
        )}
      </Kasten>
      <AlertDialog open={!!weg} onOpenChange={(offen) => !offen && setzeWeg(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{weg?.name ?? weg?.email} ausladen?</AlertDialogTitle>
            <AlertDialogDescription>Neue Änderungen sind dann nicht mehr möglich. Was schon auf dem anderen Gerät liegt, bleibt dort lesbar. Alles bisher Eingetragene bleibt im Stammbaum.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const wen = weg!.email;
                void tu(async () => {
                  await zugang.ladeAus(wen);
                  setzeFrisch("");
                });
              }}
            >
              Ausladen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
