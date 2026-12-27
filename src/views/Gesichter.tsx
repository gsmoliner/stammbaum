import { useMemo, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router";
import { Schaubildkopf } from "@/components/Schaubildkopf";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBaumsicht } from "@/lib/baumsicht";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { bekannteGesichter, useGesichter } from "@/lib/gesichtssuche";
import { schaubildadresse } from "@/lib/schaubilder";
import { cn } from "@/lib/utils";
import { ereignis, kurzName, lebensjahre } from "@/model/abfragen";
import { berechneGesichter, bestesFoto, eigenesGesicht, lageImRahmen, type Fotogesichter, type Gesicht, type Linie } from "@/model/gesichter";
import { hauptfoto } from "@/model/fotos";
import { generationsname } from "@/model/herkunft";
import type { Medium, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";
import { useGemerkt } from "@/stand/weg";

const LINIEN: { linie: Linie; text: string }[] = [
  { linie: "beide", text: "beide" },
  { linie: "vater", text: "Väter" },
  { linie: "mutter", text: "Mütter" },
];

interface Foto {
  id: string;
  adresse: string;
  medium?: Medium;
  daten?: Fotogesichter;
}

/** Gesichter einer Linie übereinander, Augen und Kinn auf gleicher Höhe: Wer sieht wem ähnlich? */
export function Gesichter({ person }: { person: Person }) {
  const baum = useBaumsicht();
  const { fotos, gast } = useStand();
  const navigiere = useNavigate();
  const [wahl, setzeWahl] = useGemerkt("linie", 0);
  const { linie } = LINIEN[wahl]!;
  const [gewaehlt, setzeGewaehlt] = useState<Person[]>([]);
  // Kommen Bilder erst nach dem Öffnen an, zählt ihre Zahl als Auslöser.
  const anzahlBilder = useSyncExternalStore(fotos.beobachte, () => fotos.alle().length);
  const vorhandene = useMemo(() => {
    const alle = new Map<string, Foto[]>();
    if (!anzahlBilder) return alle;
    for (const p of Object.values(baum.personen)) {
      const ids = [...new Set([hauptfoto(p), ...p.medienIds])].filter((id): id is string => !!id && fotos.hat(id));
      const da = ids.flatMap((id) => {
        const adresse = fotos.adresse(id);
        return adresse ? [{ id, adresse, medium: baum.medien[id] }] : [];
      });
      if (da.length) alle.set(p.id, da);
    }
    return alle;
  }, [baum, fotos, anzahlBilder]);
  const reihen = useMemo(() => berechneGesichter(baum, person, linie, (p) => vorhandene.has(p.id)), [baum, person, linie, vorhandene]);
  const gezeigte = reihen.flatMap((r) => r.flatMap((g) => [g.person, ...g.geschwister]));
  const fotosVon = (p: Person): Foto[] => (vorhandene.get(p.id) ?? []).map((f) => ({ ...f, daten: bekannteGesichter(f.id) }));
  // Für das Bild genügt das erste Foto, auf dem die Person allein ist; alle braucht erst der Vergleich.
  const sucht = useGesichter(gezeigte.flatMap((p) => {
    const da = fotosVon(p);
    const bestes = gewaehlt.includes(p) ? -1 : da.findIndex((f) => f.daten && eigenesGesicht(f.daten));
    const unbekannt = da.findIndex((f) => !f.daten);
    return gewaehlt.includes(p) ? da : bestes < 0 && unbekannt >= 0 ? [da[unbekannt]!] : [];
  }));
  const waehle = (p: Person) => setzeGewaehlt((da) => (da.includes(p) ? da.filter((x) => x !== p) : [...da.slice(-1), p]));
  const zahl = { name: "Linie", kurz: "", wahl: [0, 1, 2], text: (i: number) => LINIEN[i]!.text, wert: wahl, onWert: setzeWahl };
  const mitFoto = gezeigte.filter((p) => vorhandene.has(p.id)).length;

  return (
    <div className="flex min-h-[calc(100dvh-var(--kopfzeile)-var(--reiter))] flex-col gap-3 p-3 max-lg:gap-2 max-lg:pt-2 lg:h-[calc(100dvh-var(--wegleiste)-1px)] lg:p-5 flach:gap-2 flach:p-3 print:h-auto print:min-h-0">
      <Schaubildkopf person={person} art="gesichter" titel="Gesichter der Familie" zahl={zahl} />
      <div className="flex-1 rounded-xl border border-baumlinie/50 bg-baumflaeche p-3 sm:p-5 lg:min-h-0 lg:overflow-auto print:overflow-visible">
        {mitFoto === 0 ? (
          <div className="mx-auto max-w-xl py-6 text-center text-lg">
            <p>Von {kurzName(person)}, den Geschwistern und den Vorfahren gibt es hier noch kein Foto.</p>
            {!gast && <Button asChild className="mt-4"><Link to="/fotos">Fotos hinzufügen</Link></Button>}
          </div>
        ) : (
          <div className="mx-auto flex w-fit min-w-full flex-col items-center gap-2">
            {reihen.map((reihe, generation) => (
              <section key={generation} aria-label={generation ? generationsname(generation) : kurzName(person)} className="flex w-full flex-col items-center gap-2 break-inside-avoid">
                {generation > 0 && <h2 className="font-sans text-base font-semibold text-muted-foreground">{generationsname(generation)}</h2>}
                {reihe.some((g) => vorhandene.has(g.person.id) || g.geschwister.length) ? (
                  <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-4 sm:gap-x-8">
                    {reihe.map((g) => (
                      <div key={g.person.id} className="flex flex-wrap items-end justify-center gap-2 sm:gap-3">
                        <Bild person={g.person} foto={bestesFoto(fotosVon(g.person))} gross an={gewaehlt.includes(g.person)} onWahl={waehle} />
                        {g.geschwister.map((p) => <Bild key={p.id} person={p} foto={bestesFoto(fotosVon(p))} an={gewaehlt.includes(p)} onWahl={waehle} />)}
                      </div>
                    ))}
                  </div>
                ) : (
                  // Eine ganze Reihe ohne Foto braucht nur eine Zeile, der Platz gehört den Gesichtern.
                  <>
                    <div className="flex flex-wrap justify-center gap-2">{reihe.map((g) => <Fehlt key={g.person.id} person={g.person} />)}</div>
                    <p className="text-muted-foreground">{generation === reihen.length - 1 ? "Ab hier gibt es noch keine Fotos." : "Noch keine Fotos."}</p>
                  </>
                )}
                {generation > 0 && <span aria-hidden="true" className="h-4 w-0.5 bg-baumlinie" />}
              </section>
            )).reverse()}
          </div>
        )}
      </div>
      <p role="status" className="min-h-[1lh] text-lg leading-snug max-lg:text-base flach:text-base print:hidden">
        {sucht ? "Einen Moment, die Gesichter werden noch ausgerichtet …" : mitFoto > 1 ? "Tippe zwei Gesichter an, um sie groß nebeneinander zu sehen." : mitFoto === 1 ? "Mit einem zweiten Foto aus der Familie lassen sich Gesichter vergleichen." : ""}
      </p>
      <Dialog open={gewaehlt.length === 2} onOpenChange={(offen) => !offen && setzeGewaehlt([])}>
        <DialogContent className="max-h-[96dvh] w-fit max-w-[96vw] overflow-y-auto max-sm:p-3 sm:max-w-[96vw]">
          <DialogHeader>
            <DialogTitle className="text-2xl">Wer sieht wem ähnlich?</DialogTitle>
            <DialogDescription className="text-lg">Augen und Kinn stehen auf gleicher Höhe.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center gap-2">
            {gewaehlt.map((p) => <Grossbild key={p.id} person={p} fotos={fotosVon(p)} onMitte={p === person ? undefined : () => void navigiere(schaubildadresse(p.id, "gesichter"))} />)}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const Anfangsbuchstabe = ({ person, className }: { person: Person; className: string }) => (
  <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center rounded-full border-2 border-dashed font-serif font-semibold", geschlechtsfarbe(person.geschlecht), className)}>
    {(person.vorname || person.nachname || "?").charAt(0).toUpperCase()}
  </span>
);

const Fehlt = ({ person }: { person: Person }) => (
  <Link to={`/person/${person.id}`} className="flex min-h-11 items-center gap-2 rounded-full border border-dashed border-baumlinie/60 bg-card/60 py-1 pr-4 pl-1 leading-tight font-medium outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring">
    <Anfangsbuchstabe person={person} className="size-9 text-lg" />
    {kurzName(person)}
  </Link>
);

/** Foto im Rahmen; ist die Lage des Gesichts bekannt, so ausgerichtet wie alle anderen. */
function Rahmenbild({ foto, gesicht, alt = "", className }: { foto: Foto; gesicht?: Gesicht; alt?: string; className?: string }) {
  const lage = foto.daten && gesicht && lageImRahmen(foto.daten, gesicht);
  return (
    <span className={cn("relative block aspect-4/5 w-full overflow-hidden bg-muted", className)}>
      {/* Reicht das Foto nicht bis zum Rand, füllt es sich selbst unscharf auf. */}
      {lage && <img src={foto.adresse} alt="" className="absolute inset-0 size-full scale-125 object-cover blur-lg" />}
      <img
        src={foto.adresse}
        alt={alt}
        className={lage ? "absolute max-w-none" : "size-full object-cover object-[50%_25%]"}
        style={lage && { width: `${lage.width}%`, height: `${lage.height}%`, left: `${lage.left}%`, top: `${lage.top}%` }}
      />
    </span>
  );
}

function Bild({ person, foto, gross = false, an, onWahl }: { person: Person; foto?: Foto; gross?: boolean; an: boolean; onWahl: (p: Person) => void }) {
  if (!foto) {
    return (
      <Link to={`/person/${person.id}`} className="flex w-28 flex-col items-center gap-1 self-center rounded-lg p-1 text-center outline-none hover:bg-card/60 focus-visible:ring-[3px] focus-visible:ring-ring sm:w-40">
        <Anfangsbuchstabe person={person} className="size-16 text-2xl" />
        <span className="leading-tight font-semibold">{kurzName(person)}</span>
        <span className="text-base leading-tight text-muted-foreground">{lebensjahre(person)}<br />noch kein Foto</span>
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={an}
      onClick={() => onWahl(person)}
      className={cn("group flex cursor-pointer flex-col items-center gap-1 rounded-lg text-center outline-none", gross ? "w-36 sm:w-44 flach:w-32" : "w-24 sm:w-32 flach:w-24")}
    >
      <Rahmenbild foto={foto} gesicht={foto.daten && eigenesGesicht(foto.daten)} className="rounded-lg border-4 border-card shadow-md group-hover:border-primary/50 group-focus-visible:border-ring group-aria-pressed:border-primary" />
      <span className={cn("flex min-h-[2lh] items-center leading-tight font-semibold", gross && "font-serif sm:text-xl flach:text-base")}>{gross ? kurzName(person) : person.vorname.split(" ")[0] || kurzName(person)}</span>
      <span className="text-base leading-tight text-muted-foreground">{lebensjahre(person)}</span>
    </button>
  );
}

/** Wie alt die Person auf dem Foto ist, wenn beides bekannt ist. */
function aufnahme(person: Person, medium?: Medium): string | undefined {
  const [jahr, geboren] = [medium?.datum?.von?.j, ereignis(person, "geburt")?.datum?.von?.j];
  if (!jahr) return undefined;
  return geboren === undefined || jahr < geboren ? `Foto von ${jahr}` : `Foto von ${jahr}, mit etwa ${jahr - geboren}`;
}

/** Im Vergleich lassen sich alle Fotos durchgehen, bei Gruppen jedes Gesicht: Welches das richtige ist, weiß nur der Mensch. */
function Grossbild({ person, fotos, onMitte }: { person: Person; fotos: Foto[]; onMitte?: () => void }) {
  const auswahl = fotos.flatMap((foto): { foto: Foto; gesicht?: Gesicht; einesVon?: number }[] => {
    const eigenes = foto.daten && eigenesGesicht(foto.daten);
    if (eigenes || !foto.daten?.gesichter.length) return [{ foto, gesicht: eigenes }];
    return foto.daten.gesichter.map((gesicht) => ({ foto, gesicht, einesVon: foto.daten!.gesichter.length }));
  });
  const anfang = Math.max(0, auswahl.findIndex((a) => a.foto.id === bestesFoto(fotos)?.id));
  const [stelle, setzeStelle] = useState(anfang);
  const jetzt = auswahl[stelle % auswahl.length];
  if (!jetzt) return null;
  return (
    <div className="flex w-[min(42vw,24rem,46dvh)] flex-col items-center gap-1 text-center">
      <Rahmenbild foto={jetzt.foto} gesicht={jetzt.gesicht} alt={`Foto von ${kurzName(person)}`} className="rounded-lg" />
      <p className="mt-1 font-serif text-xl leading-tight font-semibold wrap-break-word">{kurzName(person)}</p>
      <p className="leading-snug">{[lebensjahre(person), aufnahme(person, jetzt.foto.medium)].filter(Boolean).join(" · ")}</p>
      {jetzt.einesVon && <p className="leading-snug text-muted-foreground">Auf diesem Foto sind {jetzt.einesVon} Gesichter.</p>}
      {auswahl.length > 1 && <Button variant="outline" className="border-input bg-card" onClick={() => setzeStelle((stelle + 1) % auswahl.length)}>Anderes Foto</Button>}
      {onMitte && <Button variant="ghost" className="text-primary" onClick={onMitte}>In die Mitte</Button>}
    </div>
  );
}
