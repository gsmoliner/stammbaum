import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { BitteTeilen } from "@/components/BitteTeilen";
import { BriefkastenCode } from "@/components/BriefkastenCode";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { abgelaufen, type Ergaenzungen } from "@/drive/ergaenzungen";
import { BriefkastenFehler } from "@/lib/briefkasten";
import { kurzName, vollerName } from "@/model/abfragen";
import { FELDER, fragenAn, mitAusfuellbare, type Formularperson } from "@/model/ergaenzung";
import type { Person } from "@/model/typen";
import { useStand, type DriveZugang } from "@/stand/kontext";

/** Link erstellen, über den jemand fehlende Angaben selbst einträgt. */
export function Bitten() {
  const { id = "" } = useParams();
  const { baum, drive, beispiel } = useStand();
  const person = baum.personen[id];
  if (!person) return <NichtGefunden />;
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-14 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">Um Ergänzung bitten</h1>
      <p className="mt-2 text-lg">Zu <Link to={`/person/${id}`} className="font-medium text-primary underline underline-offset-4">{vollerName(person)}</Link>. Wer den Link bekommt, trägt fehlende Angaben selbst ein. In den Stammbaum kommt nur, was du danach übernimmst.</p>
      {drive && verbunden ? (
        <Formular key={id} person={person} zugang={drive.ergaenzungen} />
      ) : (
        <div className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <p>{beispiel ? "Im Beispiel lassen sich keine Links verschicken." : "Dafür muss der Stammbaum mit Google verbunden sein."}</p>
          {drive && <Button className="mt-4" onClick={drive.verbinde} disabled={drive.stand === "verbindet"}>Mit Google verbinden</Button>}
        </div>
      )}
    </div>
  );
}

const fragen = (f: Formularperson) => [...f.felder.map((x) => FELDER[x]), f.ehen && "Hochzeit", f.scheidung && "Scheidung", f.nameDanach && "Name nach der Hochzeit", f.kinder && "Kinder", "fehlende Verwandte", "Fotos"].filter(Boolean).join(", ");

function Formular({ person, zugang }: { person: Person; zugang: DriveZugang["ergaenzungen"] }) {
  const { baum } = useStand();
  const [stand, setzeStand] = useState<Ergaenzungen>();
  const [auch, setzeAuch] = useState<ReadonlySet<string>>(new Set());
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");

  // Nur einmal laden; `zugang` ist bei jeder Änderung am Stammbaum ein neues Objekt.
  const [anfang] = useState(zugang);
  useEffect(() => {
    anfang.lade().then((da) => (da ? setzeStand(da) : setzeFehler("Dieser Stammbaum liegt in einem anderen Google Drive. Bitten kann nur verschicken, wem er gehört.")), () => setzeFehler("Google Drive ist gerade nicht erreichbar. Bitte öffne diese Seite später noch einmal."));
  }, [anfang]);

  if (!stand) return <p role="status" className="mt-8 text-muted-foreground">{fehler || "Wird geladen …"}</p>;
  if (!stand.code) return <BriefkastenCode onCode={async (code) => setzeStand(await zugang.verbinde(code))} />;

  const offen = stand.anfragen.find((a) => a.personIds[0] === person.id && !a.antwort && !abgelaufen(a));
  if (offen) {
    return (
      <section aria-label="Link verschicken" className="mt-6 rounded-xl border-2 border-primary bg-card p-5 shadow-sm kompakt:p-4">
        <h2 className="mb-2 text-2xl font-semibold">Der Link ist bereit</h2>
        <p className="mb-3">Er gilt bis {new Date(offen.endet).toLocaleDateString("de-AT", { dateStyle: "long" })} und nur für {kurzName(person)}. Schick ihn nicht in eine Gruppe.</p>
        <BitteTeilen anfrage={offen} person={person} />
        <Button asChild variant="ghost" className="mt-2 -ml-2 px-2 text-primary"><Link to="/ergaenzungen">Alle Bitten ansehen</Link></Button>
      </section>
    );
  }

  const weitere = mitAusfuellbare(baum, person);
  const erstelle = async () => {
    setzeWartet(true);
    setzeFehler("");
    try {
      const mit = weitere.filter((w) => auch.has(w.person.id));
      const neu = await zugang.bitte({
        personIds: [person.id, ...mit.map((w) => w.person.id)],
        formular: [fragenAn(baum, person), ...mit.map((w) => fragenAn(baum, w.person, w.wer))],
      });
      setzeStand({ ...stand, anfragen: [...stand.anfragen, neu] });
    } catch (e) {
      const grund = e instanceof BriefkastenFehler ? e.grund : "netz";
      // Der Code wurde bei Cloudflare geändert: noch einmal fragen.
      if (grund === "code") setzeStand({ ...stand, code: undefined });
      else setzeFehler(grund === "fehlt" ? "An dieser Adresse gibt es keinen Briefkasten. Bitte öffne die App unter alois-ahnenbuch.pages.dev." : "Das hat nicht geklappt. Bitte prüfe die Internetverbindung und versuche es noch einmal.");
    }
    setzeWartet(false);
  };
  return (
    <section aria-label="Fragen" className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
      <h2 className="mb-2 text-2xl font-semibold">Was gefragt wird</h2>
      <p><strong>{kurzName(person)}:</strong> {fragen(fragenAn(baum, person))}</p>
      {weitere.length > 0 && (
        <fieldset className="mt-5">
          <legend className="font-semibold">Auch fragen nach</legend>
          {weitere.map(({ person: p, wer }) => (
            <Label key={p.id} htmlFor={`auch-${p.id}`} className="min-h-11 items-start py-2 text-base leading-snug font-normal">
              <input
                id={`auch-${p.id}`}
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                checked={auch.has(p.id)}
                onChange={(e) => {
                  const neu = new Set(auch);
                  if (e.target.checked) neu.add(p.id);
                  else neu.delete(p.id);
                  setzeAuch(neu);
                }}
              />
              <span>{kurzName(p)} ({wer}): <span className="text-muted-foreground">{fragen(fragenAn(baum, p, wer))}</span></span>
            </Label>
          ))}
        </fieldset>
      )}
      <p className="mt-4 text-muted-foreground">Im Formular stehen nur diese Namen und Fragen. Was schon im Stammbaum steht, sieht dort niemand. Nach Krankheiten wird nicht gefragt.</p>
      <Button size="lg" className="mt-5" disabled={wartet} onClick={() => void erstelle()}><Send aria-hidden="true" />{wartet ? "Bitte warten …" : "Link erstellen"}</Button>
      <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>
    </section>
  );
}
