import { Pencil, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ElternBearbeiten } from "@/components/ElternBearbeiten";
import { FamilieBearbeiten, type Familienthema } from "@/components/FamilieBearbeiten";
import { KindUmhaengen } from "@/components/KindUmhaengen";
import { PartnerschaftFenster } from "@/components/PartnerschaftFenster";
import { VorschlagDialog, Vorschlagsinhalt } from "@/components/Lueckenvorschlag";
import { Kinderklappe } from "@/components/Kinderklappe";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { useBaumsicht } from "@/lib/baumsicht";
import { alleKinderVon, elternVon, ereignis, geschwisterVon, istUnverheiratet, kinderVon, kurzName, paarart, paarname, partnerIds, partnerIn, partnerschaftenVon, partnerwort, weitereElternVon } from "@/model/abfragen";
import { fehlendeEltern, speicherePerson, type Verwandtschaft } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { elternwort, geschwisterwort, kindwort, mitUnklarem, titelWeitereEltern } from "@/model/elternart";
import type { Elternrolle } from "@/model/funde";
import type { Familie, Geschlecht, Person } from "@/model/typen";
import { geschwisterBezug } from "@/model/zusammengehoerig";
import { cn } from "@/lib/utils";
import { useStand } from "@/stand/kontext";

const ROLLEN = ["vater", "mutter"] as const;
const nach = (g: Geschlecht, m: string, w: string, u: string) => (g === "m" ? m : g === "w" ? w : u);

interface Props {
  person: Person;
  kompakt?: boolean;
  /** Beim Bearbeiten: Überschriften und Trennlinien wie in den anderen Abschnitten, „+“ steht bei der jeweiligen Gruppe. */
  formular?: boolean;
}

/** Eltern, Partnerschaften mit Kindern und Geschwister, alles antippbar. */
export function Angehoerige({ person: echt, kompakt, formular }: Props) {
  const stand = useStand();
  const { gast } = stand;
  const sicht = useBaumsicht();
  // Neben dem Baum gilt dessen Schalter für Stiefeltern usw., auf der Personenseite steht immer alles. Bearbeitet wird nur `echt`.
  const baum = kompakt ? sicht : stand.baum;
  const person = baum.personen[echt.id] ?? echt;
  const nurLesen = kompakt || !!gast;
  const [neu, setzeNeu] = useState<Partial<Bezug> & Pick<Bezug, "art">>();
  const [elternOffen, setzeElternOffen] = useState(false);
  const [pruefe, setzePruefe] = useState<Elternrolle>();
  const vorschlaege = useLueckenvorschlaege().get(person.id);
  const [geschieden, setzeGeschieden] = useState<string>();
  const [familieOffen, setzeFamilieOffen] = useState<{ familieId: string; thema: Familienthema }>();
  const [umhaengen, setzeUmhaengen] = useState<{ kindId: string; familieId: string }>();
  const eltern = elternVon(baum, person);
  const weitereEltern = weitereElternVon(baum, person);
  const familien = partnerschaftenVon(baum, person);
  const geschwister = geschwisterVon(baum, person);
  const hinzu = (art: Verwandtschaft, text: string, mehr?: Partial<Bezug>, fuer?: string) => (
    <Button key={text} type="button" data-knopf={text} aria-label={fuer && `${text} hinzufügen für ${fuer}`} variant="outline" className="border-dashed border-input bg-card" onClick={() => setzeNeu({ art, ...mehr })}>
      <Plus aria-hidden="true" />
      {text}
    </Button>
  );

  const aendern = (familieId: string, thema: Familienthema, text: string) => (
    // Dieselben Knöpfe gibt es bei Eltern und Partnern; vorgelesen steht dabei, für wen.
    <Button key={text} type="button" variant="ghost" className="px-2 text-primary" data-knopf={text} aria-label={`${text}: ${paarname(baum, familieId) || "Familie"}`} onClick={() => setzeFamilieOffen({ familieId, thema })}>
      <Pencil aria-hidden="true" />
      {text}
    </Button>
  );
  const notizknopf = (familieId: string) => aendern(familieId, "notiz", "Notiz");
  /** Die Heirat der Eltern; bei Gästen und neben dem Baum steht sie nur bei den Eltern selbst. */
  const elternheirat = (familieId: string) => !nurLesen && partnerIds(baum.familien[familieId]!).length > 1 && <Paarangaben familie={baum.familien[familieId]!} ohneNotiz />;
  const ordnen = (familieId: string, text: string) => !nurLesen && kinderVon(baum, baum.familien[familieId]!).length > 1 && aendern(familieId, "kinder", text);
  /** Klein ganz unten: Es ist nur für Irrtümer da und keine Scheidung. */
  const loesen = (familieId: string) =>
    !nurLesen && (
      <Button type="button" variant="ghost" className="px-2 font-normal text-muted-foreground underline underline-offset-4" data-knopf="Falsch zugeordnet?" aria-label={`Falsch zugeordnet? ${paarname(baum, familieId) || "Familie"}`} onClick={() => setzeFamilieOffen({ familieId, thema: "loesen" })}>
        Falsch zugeordnet?
      </Button>
    );
  /** Vom Kind aus geht es gleich um dessen Eltern, nicht um die ganze Familie. */
  const elternAendern = (familieId: string) => (
    <Button type="button" variant="ghost" className="px-2 text-primary" data-knopf="Eltern ändern" aria-label={`Eltern ändern: ${paarname(baum, familieId) || "Familie"}`} onClick={() => setzeUmhaengen({ kindId: person.id, familieId })}>
      <Pencil aria-hidden="true" />
      Eltern ändern
    </Button>
  );
  const elternzeile = (p: Person) => (
    <div key={p.id}>
      <PersonenZeile person={p} zusatz={mitUnklarem(elternwort(person, p), person, p)} />
      {!nurLesen && p.geschlecht === "u" && <VaterOderMutter person={p} />}
    </div>
  );

  return (
    <div className="grid gap-5">
      {(eltern.length > 0 || vorschlaege || !nurLesen) && (
        <Gruppe titel="Eltern" formular={formular}>
          {eltern.map(elternzeile)}
          {eltern.length > 1 && elternheirat(person.elternFamilieId!)}
          {ROLLEN.map((rolle) => vorschlaege?.[rolle] && (
            <div key={rolle} className="px-2 py-1">
              <button
                type="button"
                onClick={() => setzePruefe(rolle)}
                className="flex min-h-14 w-full cursor-pointer flex-col items-start rounded-lg border-2 border-dashed border-primary bg-card px-3 py-2 text-left leading-snug outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring print:hidden"
              >
                <Vorschlagsinhalt person={person} vorschlag={vorschlaege[rolle][0]!} className="text-lg leading-snug" />
              </button>
            </div>
          ))}
          {!nurLesen && (
            <div className="px-2 pt-1"><Knoepfe>{fehlendeEltern(baum, person).map((art) => hinzu(art, art === "vater" ? "Vater" : "Mutter"))}</Knoepfe></div>
          )}
          {eltern.length > 0 && !nurLesen && (
            <Leiste>
              {notizknopf(person.elternFamilieId!)}
              <Button type="button" variant="ghost" className="px-2 text-primary" onClick={() => setzeElternOffen(true)}>
                <Pencil aria-hidden="true" />
                Art der Elternschaft
              </Button>
              {elternAendern(person.elternFamilieId!)}
            </Leiste>
          )}
        </Gruppe>
      )}

      {weitereEltern.length > 0 && (
        <Gruppe titel={titelWeitereEltern(baum, person)} formular={formular}>
          {weitereEltern.map(elternzeile)}
          {elternheirat(person.weitereElternFamilieId!)}
          {!nurLesen && <Leiste>{notizknopf(person.weitereElternFamilieId!)}{elternAendern(person.weitereElternFamilieId!)}</Leiste>}
        </Gruppe>
      )}

      {familien.map((f) => {
        const partner = partnerIn(baum, f, person);
        const kinder = alleKinderVon(baum, f);
        const liste = (
          <ul className={partner ? "mt-1 ml-5 border-l-2 border-border pl-3" : undefined}>
            {kinder.map((k) => (
              <li key={k.id}><PersonenZeile person={k} zusatz={mitUnklarem(kindwort(k, person), k, person)} /></li>
            ))}
          </ul>
        );
        return (
          <Gruppe key={f.id} titel={partner ? "Partnerschaft" : "Kinder"} formular={formular}>
            {partner && (
              <>
                <PersonenZeile person={partner} zusatz={nach(partner.geschlecht, "Partner", "Partnerin", "Partner/in")} />
                <Paarangaben familie={f} />
              </>
            )}
            {/* Ohne Partner sagt schon die Überschrift „Kinder“, worum es geht. */}
            {kinder.length > 0 && (partner ? <Kinderklappe familieId={f.id} anzahl={kinder.length}>{liste}</Kinderklappe> : liste)}
            {formular && <div className="px-2 py-1"><Knoepfe>{hinzu("kind", "Kind", { familieId: f.id }, paarname(baum, f.id))}</Knoepfe></div>}
            {!nurLesen && <Leiste>{ordnen(f.id, "Kinder ordnen")}{notizknopf(f.id)}{loesen(f.id)}</Leiste>}
          </Gruppe>
        );
      })}

      {geschwister.length > 0 && (
        <Gruppe titel="Geschwister" formular={formular}>
          {geschwister.map((g) => <PersonenZeile key={g.person.id} person={g.person} zusatz={geschwisterwort(g)} />)}
          {!nurLesen && person.elternFamilieId && <Leiste>{ordnen(person.elternFamilieId, "Geschwister ordnen")}</Leiste>}
        </Gruppe>
      )}

      {!nurLesen && (
        <Knoepfe trennlinie={formular}>
          {hinzu("partner", partnerwort(baum, person))}
          {!(formular && familien.length) && hinzu("kind", "Kind")}
          {!person.elternNichtHier && hinzu("kind", "Geschwister", geschwisterBezug(stand.baum, echt))}
        </Knoepfe>
      )}
      {familieOffen && <FamilieBearbeiten {...familieOffen} onZu={() => setzeFamilieOffen(undefined)} onGeschieden={() => (setzeGeschieden(familieOffen.familieId), setzeFamilieOffen(undefined))} onKind={(kindId) => (setzeUmhaengen({ kindId, familieId: familieOffen.familieId }), setzeFamilieOffen(undefined))} />}
      {umhaengen && <KindUmhaengen {...umhaengen} onZu={() => setzeUmhaengen(undefined)} />}
      {geschieden && <PartnerschaftFenster familieId={geschieden} stand="geschieden" onZu={() => setzeGeschieden(undefined)} />}
      {pruefe && <VorschlagDialog person={echt} rolle={pruefe} onZu={() => setzePruefe(undefined)} onSelbst={() => setzeNeu({ art: pruefe })} />}
      {elternOffen && <ElternBearbeiten personId={person.id} onZu={() => setzeElternOffen(false)} onNeu={(art) => (setzeElternOffen(false), setzeNeu({ art, weitere: true }))} onUmhaengen={(familieId) => (setzeElternOffen(false), setzeUmhaengen({ kindId: person.id, familieId }))} />}
      {neu && <PersonHinzufuegen bezug={{ person: echt, ...neu }} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

/** Fehlt das Geschlecht, steht nur „Elternteil“ da. Hier lässt es sich gleich beheben. */
function VaterOderMutter({ person }: { person: Person }) {
  const { aendere } = useStand();
  const name = kurzName(person);
  const waehle = (geschlecht: Geschlecht, wort: string) =>
    aendere(`${name} ist jetzt ${wort}`, (stand, urheber) => speicherePerson(stand, { ...stand.personen[person.id]!, geschlecht }, urheber));
  return (
    <div role="group" aria-label={`Ist ${name} Vater oder Mutter?`} className="flex flex-wrap items-center gap-2 pb-1 pl-16">
      <span className="text-muted-foreground">Vater oder Mutter?</span>
      <span className="flex gap-2">
        {([["m", "Vater"], ["w", "Mutter"]] as const).map(([wert, wort]) => (
          <Button key={wert} type="button" variant="outline" className="border-input bg-card" data-knopf={wort} aria-label={`${wort}: ${name}`} onClick={() => waehle(wert, wort)}>{wort}</Button>
        ))}
      </span>
    </div>
  );
}

function Gruppe({ titel, formular, children }: { titel: string; formular?: boolean; children: ReactNode }) {
  return (
    <section className={cn(formular && "border-t pt-4 first:border-t-0 first:pt-0 lg:pt-3")}>
      <h3 className={cn("mb-1", formular ? "font-serif text-lg font-semibold" : "font-sans font-semibold text-muted-foreground")}>{titel}</h3>
      <div className="-mx-2">{children}</div>
    </section>
  );
}

function Knoepfe({ trennlinie, children }: { trennlinie?: boolean; children: ReactNode }) {
  return <div className={cn("flex flex-wrap gap-2 empty:hidden", trennlinie && "border-t pt-4 lg:pt-3")}>{children}</div>;
}

function Leiste({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-2 empty:hidden">{children}</div>;
}

/** Heirat, Scheidung und Notiz eines Paares in Worten. Ein Klick auf Heirat oder Scheidung öffnet beides zum Ändern. */
export function Paarangaben({ familie, ohneNotiz }: { familie: Familie; ohneNotiz?: boolean }) {
  const { baum, gast } = useStand();
  const [offen, setzeOffen] = useState(false);
  const teile = (["heirat", "scheidung"] as const).flatMap((art) => {
    const e = ereignis(familie, art);
    if (!e) return [];
    const wann = [e.datum && zeigeDatum(e.datum), e.ort].filter(Boolean).join(" · ");
    return `${art === "heirat" ? "geheiratet" : "geschieden"}${wann ? ` ${wann}` : ""}`;
  });
  if (istUnverheiratet(familie)) teile.push("nicht verheiratet");
  else if (!teile.length && !gast && paarart(baum, familie) === "partner") teile.push("keine Hochzeit eingetragen");
  const zeile = "px-2 pl-16 leading-snug whitespace-pre-line text-muted-foreground";
  return (
    <>
      {gast ? teile.map((t) => <p key={t} className={zeile}>{t}</p>) : teile.length > 0 && (
        <Button type="button" variant="ghost" data-knopf="Partnerschaft" title="Hochzeit und Scheidung ändern" className="ml-14 h-auto min-h-11 dicht:h-auto dicht:min-h-9 flex-col items-start gap-0 px-2 py-1 text-left leading-snug font-normal whitespace-normal text-muted-foreground underline underline-offset-4" onClick={() => setzeOffen(true)}>
          {teile.map((t, i) => <span key={t}>{t}{i === teile.length - 1 && <Pencil aria-hidden="true" className="ml-1.5 inline size-3.5 align-[-0.1em] print:hidden" />}</span>)}
        </Button>
      )}
      {!ohneNotiz && familie.notiz && <p className={zeile}>{familie.notiz}</p>}
      {offen && <PartnerschaftFenster familieId={familie.id} onZu={() => setzeOffen(false)} />}
    </>
  );
}
