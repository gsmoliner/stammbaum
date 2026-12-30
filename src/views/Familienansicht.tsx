import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronsDown, ChevronsUp, Plus, UserRound } from "lucide-react";
import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Paarangaben } from "@/components/Angehoerige";
import { Ansichtsmenue } from "@/components/Ansichtsmenue";
import { Baumleiste, Baumsuche } from "@/components/Baumkopf";
import { Baumumschalter } from "@/components/Baumumschalter";
import { Bildnis } from "@/components/Bildnis";
import { Datenluecken } from "@/components/Datenluecken";
import { Elternwahl } from "@/components/Elternwahl";
import { EigeneBeitraege } from "@/components/EigeneBeitraege";
import { Kurzhinweise } from "@/components/Kurzhinweise";
import { VorschlagDialog, Vorschlagsinhalt } from "@/components/Lueckenvorschlag";
import { Kinderklappe } from "@/components/Kinderklappe";
import { PersonenZeile } from "@/components/PersonenZeile";
import { ImBaumHinzufuegen } from "@/components/ImBaumHinzufuegen";
import type { Bezug } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { geschlechtsfarbe } from "@/lib/geschlecht";
import { useBaumsicht } from "@/lib/baumsicht";
import { useKinderOffen } from "@/lib/kinderliste";
import { useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { useFlach, useSchmal } from "@/lib/schmal";
import { cn } from "@/lib/utils";
import {
  alleElternVon,
  alleKinderVon,
  alterText,
  elternVon,
  ereignis,
  geschwisterVon,
  kurzName,
  istVerstorben,
  kastenzeile,
  lebenszeile,
  paarart,
  partnerIn,
  partnerschaftenVon,
  vollerName,
  weitereElternVon,
  type Paarart,
} from "@/model/abfragen";
import { fehlendeEltern } from "@/model/bearbeiten";
import { besonderesElternwort, besonderesKindwort, elternwort, geschwisterwort, gibtElternangaben, hatElternangaben, titelWeitereEltern } from "@/model/elternart";
import type { Elternrolle } from "@/model/funde";
import type { Familie, Person } from "@/model/typen";
import { geschwisterBezug } from "@/model/zusammengehoerig";
import { nachkommen, zweigenden } from "@/model/wandern";
import { useStand } from "@/stand/kontext";
import { useGemerkt, useWeg, wanderweg } from "@/stand/weg";

interface Props {
  person: Person;
  /** Wer zuvor in der Mitte stand; wird kurz markiert, damit man sieht, woher man kommt. */
  vorigeId?: string;
}

/** Stammbaum am Handy, am PC wählbar: Eltern oben, die Person in der Mitte, darunter Partner und Kinder. Antippen rückt in die Mitte. */
export function Familienansicht({ person, vorigeId }: Props) {
  const { baum, gast, mitbauen } = useStand();
  const schmal = useSchmal();
  const flach = useFlach();
  const navigiere = useNavigate();
  const suche = (p: Person) => void navigiere(`/baum/${p.id}`);
  const [neu, setzeNeu] = useState<Bezug>();
  const nurLesen = !!gast && !mitbauen;
  const hinzu = mitbauen?.fuelle ?? setzeNeu;
  const [pruefe, setzePruefe] = useState<Elternrolle>();
  const vorschlaege = useLueckenvorschlaege().get(person.id);
  const sicht = useBaumsicht();
  // Je nach Schalter ohne die Angaben zu den Eltern; `person` selbst bleibt vollständig, denn sie wird hier auch bearbeitet.
  const gezeigt = sicht.personen[person.id]!;
  const eltern = elternVon(sicht, gezeigt);
  const weitereEltern = weitereElternVon(sicht, gezeigt);
  const geschwister = geschwisterVon(sicht, gezeigt);
  const familien = partnerschaftenVon(baum, person);
  // Die jetzige oder letzte Ehe offen, die anderen zum Aufklappen.
  const ungeschieden = familien.findLast((f) => !ereignis(f, "scheidung"));
  const ungeschiedenMit = ungeschieden && partnerIn(baum, ungeschieden, person);
  // Nach einer Scheidung rückt keine frühere, durch Tod beendete Ehe nach vorn, sonst wäre das eben Eingetragene verschwunden.
  const offen = ungeschiedenMit && istVerstorben(ungeschiedenMit) ? familien.at(-1) : (ungeschieden ?? familien.at(-1));
  const weitere = familien.filter((f) => f !== offen);

  // Gäste kommen sonst nur über die Eltern dorthin; die sind oft gerade die Lücke.
  const mitGeschwistern = (!gast || !!mitbauen?.fuelle) && !person.elternNichtHier;
  const geschwisterfeld = mitGeschwistern && <Ergaenzen art="geschwister" onKlick={() => (mitbauen?.fuelle ? mitbauen.fuelle({ person, art: "geschwister" }) : setzeNeu(geschwisterBezug(baum, person)))} />;
  const geschwistertitel = geschwister.length === 1 ? "1 Geschwister" : `${geschwister.length} Geschwister`;
  const geschwisterliste = <Personenliste personen={geschwister.map((g) => ({ person: g.person, zusatz: g.art && geschwisterwort(g) }))} vorigeId={vorigeId} />;

  // Am Handy nur dort, wo der Schalter etwas ändert; sonst stünde er unter jeder Familie.
  const betroffen = [person, ...familien.flatMap((f) => alleKinderVon(baum, f)), ...geschwisterVon(baum, person).map((g) => g.person)].some(hatElternangaben);

  const plaetze: ReactNode[] = [
    ...eltern.map((p) => <Elternkarte key={p.id} person={p} wort={besonderesElternwort(gezeigt, p)} markiert={p.id === vorigeId} />),
    ...(nurLesen ? [] : fehlendeEltern(baum, person)).map((art) => vorschlaege?.[art] ? (
      <button
        key={art}
        type="button"
        onClick={() => setzePruefe(art)}
        className={cn("flex size-full min-h-32 flach:min-h-16 cursor-pointer flex-col items-center justify-center border-[3px] border-dashed border-primary bg-card p-2 text-center leading-tight outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring", art === "mutter" ? "rounded-[1.6rem]" : "rounded-xl")}
      >
        <Vorschlagsinhalt person={person} vorschlag={vorschlaege[art][0]!} className="text-lg leading-tight" />
      </button>
    ) : (
      <button
        key={art}
        type="button"
        onClick={() => hinzu({ person, art })}
        className={cn("flex size-full min-h-32 flach:min-h-16 cursor-pointer flex-col items-center justify-center border-2 border-dashed border-baumlinie p-2 text-center leading-tight outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring", art === "mutter" ? "rounded-[1.6rem]" : "rounded-xl")}
      >
        <Plus aria-hidden="true" className="size-5" />
        {art === "vater" ? "Vater" : "Mutter"} hinzufügen
      </button>
    )),
  ];
  // Die Mutter steht rechts, auch wenn nur sie bekannt ist.
  if (eltern.length === 1 && eltern[0]!.geschlecht === "w") plaetze.reverse();

  return (
    <div className="flex-1 bg-baumflaeche p-3 pb-6 sm:max-lg:px-[max(0.75rem,calc(50%-18rem))] lg:px-4 lg:pt-4 xl:px-5 xl:pt-5 flach:px-3 flach:pt-2">
      {schmal ? (
        <>
          <h1 className="sr-only">Stammbaum von {kurzName(person)}</h1>
          {/* Rollt nicht weg, sonst findet man am Ende einer großen Familie nicht zurück. */}
          <div className="sticky top-(--kopfzeile) z-10 -mx-3 -mt-3 mb-1 bg-baumflaeche px-3 py-2"><div className="flex items-center gap-1"><Baumumschalter aktiv="familie" personId={person.id} className="min-w-0 flex-1" /><Baumsuche nurSymbol ohne={[person.id]} onWahl={suche} /></div></div>
        </>
      ) : (
        <div className="sticky top-[calc(var(--wegleiste)+1px)] z-10 -mx-4 -mt-4 mb-2 bg-baumflaeche px-4 py-3 xl:-mx-5 xl:-mt-5 xl:px-5 flach:-mx-3 flach:-mt-2 flach:mb-1 flach:px-3 flach:py-2 print:static"><Baumleiste aktiv="familie" person={person}><Baumsuche ohne={[person.id]} onWahl={suche} />{gibtElternangaben(baum) && <Ansichtsmenue><Elternwahl zeile /></Ansichtsmenue>}</Baumleiste></div>
      )}
      <Kurzhinweise ansicht="familie" className="mx-auto mb-4 max-w-xl" />
      <Wegzeile />
      {/* Am PC stehen die Geschwister rechts neben der Person. Die letzte Zeile nimmt auf, was dort länger ist. */}
      <div
        className={cn(
          "animate-in duration-300 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none lg:grid lg:grid-rows-[auto_auto_1fr] lg:justify-center lg:gap-x-8 flach:gap-x-6",
          geschwister.length > 0 || mitGeschwistern ? "lg:grid-cols-[minmax(0,36rem)_minmax(0,18rem)] flach:grid-cols-[minmax(0,42rem)_minmax(0,18rem)]" : "lg:grid-cols-[minmax(0,36rem)] flach:grid-cols-[minmax(0,42rem)]",
        )}
      >
        <div className="lg:col-start-1 lg:row-start-1">
          <h2 className="sr-only">Eltern</h2>
          {weitereEltern.length > 0 && (
            <section className="mb-3 rounded-xl border-2 border-dashed border-baumlinie px-2 py-1">
              <h3 className="px-2 pt-1 font-sans font-semibold">{titelWeitereEltern(sicht, gezeigt)}</h3>
              {weitereEltern.map((p) => <PersonenZeile key={p.id} person={p} ziel={`/baum/${p.id}`} zusatz={elternwort(gezeigt, p)} ende={alleElternVon(sicht, p).length > 0 && <Weiter hoch className="ml-auto" />} />)}
            </section>
          )}
          <ul className="grid grid-cols-2 gap-3">{plaetze.map((p, i) => <li key={i}>{p}</li>)}</ul>
          {plaetze.length > 0 && (
            <>
              <div aria-hidden="true" className={cn("mx-[25%] h-3 flach:h-2 rounded-b-md border-x-2 border-b-2 border-baumlinie", eltern.length > 0 && eltern.every((e) => besonderesElternwort(gezeigt, e)) && "border-dashed")} />
              <Strich />
            </>
          )}
        </div>

        <section
          aria-label={vollerName(person)}
          className={cn("border-4 border-primary bg-card p-3 shadow-sm flach:px-3 flach:py-2 lg:col-start-1 lg:row-start-2", person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-xl")}
        >
          <div className="flex items-center gap-3">
            <Bildnis person={person} groesse="mittel" />
            <div className="min-w-0 flex-1">
              <p className="font-serif text-2xl leading-tight font-semibold wrap-break-word">{vollerName(person)}</p>
              <p className="leading-snug">{lebenszeile(person, "geburt")}</p>
              <p className="leading-snug">{lebenszeile(person, "tod")}</p>
              <p className="leading-snug text-muted-foreground">{alterText(person)}</p>
            </div>
          </div>
          <EigeneBeitraege person={person} className="mt-3" />
          <div className="mt-3 grid empty:hidden"><Datenluecken person={person} /></div>
          {/* Bei wenig Höhe alle drei in einer Zeile. */}
          <div data-dicht={flach ? "" : undefined} className="flach:mt-2 flach:flex flach:flex-wrap flach:gap-2">
            <div className="mt-3 flex flex-wrap gap-2 *:flex-1 flach:contents">
              <Button asChild><Link to={`/person/${person.id}`}><UserRound aria-hidden="true" />Personenseite</Link></Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 *:flex-1 empty:hidden flach:contents">
              <Zweigsprung person={person} wohin="zurueck" />
              <Zweigsprung person={person} wohin="vor" />
            </div>
          </div>
        </section>

        {(geschwister.length > 0 || (mitGeschwistern && !schmal)) && (
          <div className="grid content-start gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-2">
            {!geschwister.length ? null : schmal ? (
              <Klappe name="geschwister" titel={geschwistertitel}>{geschwisterliste}</Klappe>
            ) : (
              <div>
                <h2 className="mb-1 px-1 font-sans font-semibold">{geschwistertitel}</h2>
                {geschwisterliste}
              </div>
            )}
            {!schmal && geschwisterfeld}
          </div>
        )}
        <div className="lg:col-start-1 lg:row-start-3">
          {offen && (
            <>
              <Strich art={partnerIn(baum, offen, person) && paarart(baum, offen, !!gast)} />
              <Familienblock familie={offen} person={person} vorigeId={vorigeId} onNeu={hinzu} />
            </>
          )}
          {!offen && !nurLesen && (
            <>
              <Strich />
              <div className="grid grid-cols-2 gap-3">
                <Ergaenzen art="partner" onKlick={() => hinzu({ person, art: "partner" })} />
                <Ergaenzen art="kind" onKlick={() => hinzu({ person, art: "kind" })} />
              </div>
            </>
          )}
          {weitere.map((f) => {
            const partner = partnerIn(baum, f, person);
            return (
              <Klappe key={f.id} name={f.id} titel={partner ? `${paarart(baum, f, !!gast) === "partner" ? "Weitere Partnerschaft" : "Weitere Ehe"} mit ${kurzName(partner)}` : "Weitere Kinder"}>
                <Familienblock familie={f} person={person} vorigeId={vorigeId} onNeu={hinzu} />
              </Klappe>
            );
          })}
          {!nurLesen && familien.some((f) => partnerIn(baum, f, person)) && <div className="mt-3"><Ergaenzen art="weiterer" onKlick={() => hinzu({ person, art: "partner" })} /></div>}
          {schmal && betroffen && <Elternwahl className="mt-3" />}
          {/* Am Handy ganz unten, damit die Linie zum Partner nicht unterbrochen ist. */}
          {schmal && geschwisterfeld && <div className="mt-3">{geschwisterfeld}</div>}
        </div>
      </div>
      {pruefe && <VorschlagDialog person={person} rolle={pruefe} onZu={() => setzePruefe(undefined)} onSelbst={() => setzeNeu({ person, art: pruefe })} />}
      {neu && <ImBaumHinzufuegen bezug={neu} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

/** Der Weg bis hierher; ein Tipp springt zurück. Am PC steht er schon oben in der Leiste. */
function Wegzeile() {
  const { baum } = useStand();
  const weg = wanderweg(baum, useWeg());
  const zeile = useRef<HTMLOListElement>(null);
  // Bei einem langen Weg ist das Ende zu sehen.
  useLayoutEffect(() => {
    if (zeile.current) zeile.current.scrollLeft = zeile.current.scrollWidth;
  });
  if (weg.length < 2) return null;
  return (
    <nav aria-label="Weg bis hierher" className="-mt-2 mb-1 lg:hidden">
      <ol ref={zeile} className="flex items-center overflow-x-auto">
        {weg.map((id, i) => {
          const p = baum.personen[id]!;
          const hier = i === weg.length - 1;
          const name = p.vorname || kurzName(p);
          return (
            <Fragment key={id}>
              {i > 0 && <li aria-hidden="true"><ChevronRight className="size-4 text-muted-foreground" /></li>}
              <li className="shrink-0">
                {hier ? (
                  <span aria-current="true" className="flex min-h-11 items-center px-1.5 font-semibold">{name}</span>
                ) : (
                  <Link to={`/baum/${id}`} className="flex min-h-11 min-w-11 items-center justify-center rounded-md px-1.5 text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset">{name}</Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

const SPRUNG = {
  zurueck: { name: "Ganz zurück", Symbol: ChevronsUp, frage: "Zu welchem der ältesten Vorfahren?", wie: "zurück" },
  vor: { name: "Ganz nach vorn", Symbol: ChevronsDown, frage: "Zu wem von den jüngsten Nachkommen?", wie: "nach vorn" },
};

/** Springt an den Anfang oder das Ende des Zweigs; gibt es dort mehrere, wählt man aus. */
function Zweigsprung({ person, wohin }: { person: Person; wohin: "zurueck" | "vor" }) {
  const { baum: gezeigt, mitbauen } = useStand();
  const baum = mitbauen?.echt ?? gezeigt;
  const [offen, setzeOffen] = useState(false);
  const enden = useMemo(() => (baum.personen[person.id] ? zweigenden(baum, baum.personen[person.id]!, wohin) : []), [baum, person, wohin]);
  const { name, Symbol, frage, wie } = SPRUNG[wohin];
  if (!enden.length) return null;
  const inhalt = <><Symbol aria-hidden="true" />{name}</>;
  if (enden.length === 1) {
    return <Button asChild variant="outline" className="border-input bg-card"><Link to={`/baum/${enden[0]!.person.id}`}>{inhalt}</Link></Button>;
  }
  return (
    <>
      <Button variant="outline" className="border-input bg-card" onClick={() => setzeOffen(true)}>{inhalt}</Button>
      <Dialog open={offen} onOpenChange={setzeOffen}>
        <DialogContent>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{frage}</DialogDescription>
          <ul className="grid gap-1">
            {enden.map(({ person: p, generationen }) => (
              <li key={p.id}>
                <PersonenZeile person={p} ziel={`/baum/${p.id}`} zusatz={`${generationen === 1 ? "1 Generation" : `${generationen} Generationen`} ${wie}`} />
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Wie am Kästchen im großen Baum: Hier geht es weiter. Ohne Pfeil endet der Zweig. */
const Weiter = ({ hoch, className }: { hoch?: boolean; className?: string }) => (
  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-card text-foreground", className)}>
    {hoch ? <ArrowUp aria-hidden="true" className="size-4" /> : <ArrowDown aria-hidden="true" className="size-4" />}
    <span className="sr-only">{hoch ? "Eltern eingetragen" : "Kinder eingetragen"}</span>
  </span>
);

/** Doppelt zur Ehefrau oder zum Ehemann, gestrichelt ohne Heirat, wie im großen Baum. */
const Strich = ({ art }: { art?: Paarart }) => (
  <div
    aria-hidden="true"
    className={cn(
      "mx-auto h-4 border-baumlinie flach:h-2.5",
      art === "ehe" ? "w-2 border-x-2" : art === "partner" || art === "getrennt" ? "w-0 border-l-2 border-dashed" : "w-0 border-l-2",
    )}
  />
);

function Elternkarte({ person, wort, markiert }: { person: Person; wort?: string; markiert: boolean }) {
  const { baum, mitbauen } = useStand();
  const marke = mitbauen?.eigene.has(person.id) && mitbauen.marke(person.id);
  if (marke && !mitbauen?.weiter) {
    return (
      <button
        type="button"
        onClick={() => mitbauen!.zeige(person.id)}
        className="flex size-full min-h-32 flach:min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-baumlinie p-2 text-center outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <span className="max-w-full font-serif text-lg leading-tight font-semibold wrap-break-word hyphens-auto">{kurzName(person)}</span>
        <span className="leading-tight">{kastenzeile(person)}</span>
        <span className="leading-tight text-muted-foreground">{marke}</span>
      </button>
    );
  }
  return (
    <Link
      to={`/baum/${person.id}`}
      className={cn(
        "relative flex size-full min-h-32 flex-col items-center gap-1 border-2 p-2 text-center shadow-sm flach:min-h-16 flach:justify-center flach:gap-0 flach:pl-15 flach:pr-10 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        geschlechtsfarbe(person.geschlecht, istVerstorben(person)),
        person.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-xl",
        marke && "border-dashed border-baumlinie bg-baumflaeche shadow-none",
        markiert && "animate-woher",
      )}
    >
      {/* Bei wenig Höhe steht das Bild links neben dem Namen. */}
      <span className="flach:absolute flach:top-1/2 flach:left-2 flach:-translate-y-1/2"><Bildnis person={person} /></span>
      <span className="max-w-full font-serif text-lg leading-tight font-semibold wrap-break-word hyphens-auto">{kurzName(person)}</span>
      <span className="leading-tight">{kastenzeile(person)}</span>
      {marke && <span className="leading-tight">{marke}</span>}
      {wort && <span className="rounded-full border-2 border-dashed border-baumlinie bg-card px-2 leading-snug">{wort}</span>}
      {elternVon(baum, person).length > 0 && <Weiter hoch className="absolute top-2 right-2 flach:top-1/2 flach:-translate-y-1/2" />}
    </Link>
  );
}

/** Leeres Feld wie bei fehlenden Eltern, nur flacher. */
const Ergaenzen = ({ art, onKlick }: { art: "partner" | "weiterer" | "kind" | "geschwister"; onKlick: () => void }) => (
  <button
    type="button"
    onClick={onKlick}
    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-dashed border-baumlinie px-2 py-1 text-center leading-tight outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring"
  >
    <Plus aria-hidden="true" className="size-5 shrink-0" />
    {{ kind: "Kind", partner: "Partner/in", weiterer: "Weiteren Partner", geschwister: "Geschwister" }[art]} hinzufügen
  </button>
);

interface FamilienblockProps {
  familie: Familie;
  person: Person;
  vorigeId?: string;
  onNeu: (bezug: Bezug) => void;
}

function Familienblock({ familie, person, vorigeId, onNeu }: FamilienblockProps) {
  const { baum, gast, mitbauen } = useStand();
  const partner = partnerIn(baum, familie, person);
  const sicht = useBaumsicht();
  const kinder = alleKinderVon(sicht, sicht.familien[familie.id]!);
  const flach = useFlach();
  const kindfeld = (!gast || mitbauen) && <Ergaenzen art="kind" onKlick={() => onNeu({ person, art: "kind", familieId: familie.id })} />;
  // Bei wenig Höhe stehen die Kinder zu zweit nebeneinander und das leere Feld gleich dahinter.
  const [kinderOffen] = useKinderOffen(familie.id);
  const dahinter = flach && kinderOffen && kinder.length > 0;
  return (
    <>
      {partner && (
        <div className={cn("border-2 p-1 shadow-sm", partner.geschlecht === "w" ? "rounded-[1.6rem]" : "rounded-xl", geschlechtsfarbe(partner.geschlecht, istVerstorben(partner)), partner.id === vorigeId && "animate-woher")}>
          <PersonenZeile
            person={partner}
            ziel={`/baum/${partner.id}`}
            zusatz={{ m: "Partner", w: "Partnerin", u: "Partner/in" }[partner.geschlecht]}
          />
          <Paarangaben familie={familie} />
        </div>
      )}
      {kinder.length > 0 && (
        <Kinderklappe familieId={familie.id} anzahl={kinder.length} className="mt-2 px-1 flach:mt-0">
          <Personenliste personen={kinder.map((k) => ({ person: k, zusatz: besonderesKindwort(k, person) }))} vorigeId={vorigeId} nebeneinander ende={dahinter && kindfeld} />
        </Kinderklappe>
      )}
      {kindfeld && !(dahinter && partner) && (
        <div className={cn("mt-3 grid gap-3", !partner && !dahinter && "grid-cols-2")}>
          {!partner && <Ergaenzen art="partner" onKlick={() => onNeu({ person, art: "partner" })} />}
          {!dahinter && kindfeld}
        </div>
      )}
    </>
  );
}

interface PersonenlisteProps {
  personen: { person: Person; zusatz?: string }[];
  vorigeId?: string;
  /** Bei wenig Höhe zu zweit in einer Zeile. */
  nebeneinander?: boolean;
  ende?: ReactNode;
}

function Personenliste({ personen, vorigeId, nebeneinander, ende }: PersonenlisteProps) {
  const { baum } = useStand();
  return (
    <ul className={cn("ml-3 grid gap-2 border-l-2 border-baumlinie pl-3", nebeneinander && "flach:grid-cols-2")}>
      {personen.map(({ person: p, zusatz }) => (
        <li key={p.id} className={cn("rounded-xl border bg-card shadow-sm", p.id === vorigeId && "animate-woher")}>
          <PersonenZeile person={p} ziel={`/baum/${p.id}`} zusatz={zusatz} ende={nachkommen(baum, p).length > 0 && <Weiter className="ml-auto" />} />
        </li>
      ))}
      {ende && <li className="grid">{ende}</li>}
    </ul>
  );
}

function Klappe({ name, titel, children }: { name: string; titel: string; children: ReactNode }) {
  const [offen, setzeOffen] = useGemerkt(`klappe ${name}`, false);
  return (
    <div className="mt-3">
      <Button
        variant="outline"
        aria-expanded={offen}
        className="h-auto min-h-11 w-full justify-between border-input bg-card py-2 text-left whitespace-normal"
        onClick={() => setzeOffen(!offen)}
      >
        {titel}
        <ChevronDown aria-hidden="true" className={cn("transition-transform", offen && "rotate-180")} />
      </Button>
      {offen && <div className="mt-2">{children}</div>}
    </div>
  );
}
