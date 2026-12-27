import { Pencil, Plus, Unlink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ElternBearbeiten } from "@/components/ElternBearbeiten";
import { FamilieBearbeiten, type Familienthema } from "@/components/FamilieBearbeiten";
import { HeiratFrage } from "@/components/HeiratFrage";
import { VorschlagDialog, Vorschlagsinhalt } from "@/components/Lueckenvorschlag";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { useBaumsicht } from "@/lib/baumsicht";
import { alleKinderVon, elternVon, ereignis, familienVon, geschwisterVon, kinderVon, kurzName, paarart, paarname, partnerIds, partnerIn, weitereElternVon } from "@/model/abfragen";
import { fehlendeEltern, speicherePerson, type Verwandtschaft } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import { elternwort, geschwisterwort, kindwort, mitUnklarem, titelWeitereEltern } from "@/model/elternart";
import type { Elternrolle } from "@/model/funde";
import type { Familie, Geschlecht, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const ROLLEN = ["vater", "mutter"] as const;
const nach = (g: Geschlecht, m: string, w: string, u: string) => (g === "m" ? m : g === "w" ? w : u);

/** Eltern, Partnerschaften mit Kindern und Geschwister, alles antippbar. */
export function Angehoerige({ person: echt, kompakt }: { person: Person; kompakt?: boolean }) {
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
  const [familieOffen, setzeFamilieOffen] = useState<{ familieId: string; thema: Familienthema }>();
  const eltern = elternVon(baum, person);
  const weitereEltern = weitereElternVon(baum, person);
  const familien = familienVon(baum, person);
  const geschwister = geschwisterVon(baum, person);
  const hinzu = (art: Verwandtschaft, text: string, mehr?: Partial<Bezug>) => (
    <Button key={text} type="button" variant="outline" className="border-dashed border-input bg-card" onClick={() => setzeNeu({ art, ...mehr })}>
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
  const paarknoepfe = (familieId: string) => [
    partnerIds(baum.familien[familieId]!).length > 1 && aendern(familieId, "heirat", "Heirat"),
    aendern(familieId, "notiz", "Notiz"),
  ];
  const ordnen = (familieId: string, text: string) => !nurLesen && kinderVon(baum, baum.familien[familieId]!).length > 1 && aendern(familieId, "kinder", text);
  /** Steht abseits neben der Überschrift, damit man es nicht statt „Heirat“ oder „Notiz“ trifft. */
  const loesen = (familieId: string) =>
    !nurLesen && (
      <Button type="button" variant="ghost" className="px-2 font-normal text-muted-foreground" data-knopf="Verbindung lösen" aria-label={`Verbindung lösen: ${paarname(baum, familieId) || "Familie"}`} onClick={() => setzeFamilieOffen({ familieId, thema: "loesen" })}>
        <Unlink aria-hidden="true" />
        Verbindung lösen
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
        <Gruppe titel="Eltern" aktion={eltern.length > 0 && loesen(person.elternFamilieId!)}>
          {eltern.map(elternzeile)}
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
              {paarknoepfe(person.elternFamilieId!)}
              <Button type="button" variant="ghost" className="px-2 text-primary" onClick={() => setzeElternOffen(true)}>
                <Pencil aria-hidden="true" />
                Art der Elternschaft
              </Button>
            </Leiste>
          )}
        </Gruppe>
      )}

      {weitereEltern.length > 0 && (
        <Gruppe titel={titelWeitereEltern(baum, person)} aktion={loesen(person.weitereElternFamilieId!)}>
          {weitereEltern.map(elternzeile)}
          {!nurLesen && <Leiste>{paarknoepfe(person.weitereElternFamilieId!)}</Leiste>}
        </Gruppe>
      )}

      {familien.map((f) => {
        const partner = partnerIn(baum, f, person);
        const kinder = alleKinderVon(baum, f);
        return (
          <Gruppe key={f.id} titel={partner ? "Partnerschaft" : "Kinder"} aktion={loesen(f.id)}>
            {partner && (
              <>
                <PersonenZeile person={partner} zusatz={nach(partner.geschlecht, "Partner", "Partnerin", "Partner/in")} />
                <Paarangaben familie={f} />
              </>
            )}
            {!nurLesen && partner && <Leiste>{paarknoepfe(f.id)}</Leiste>}
            {kinder.length > 0 && (
              <ul className={partner ? "mt-1 ml-5 border-l-2 border-border pl-3" : undefined}>
                {kinder.map((k) => (
                  <li key={k.id}><PersonenZeile person={k} zusatz={mitUnklarem(kindwort(k, person), k, person)} /></li>
                ))}
              </ul>
            )}
            {!nurLesen && <Leiste>{ordnen(f.id, "Kinder ordnen")}{!partner && paarknoepfe(f.id)}</Leiste>}
          </Gruppe>
        );
      })}

      {geschwister.length > 0 && (
        <Gruppe titel="Geschwister">
          {geschwister.map((g) => <PersonenZeile key={g.person.id} person={g.person} zusatz={geschwisterwort(g)} />)}
          {!nurLesen && person.elternFamilieId && <Leiste>{ordnen(person.elternFamilieId, "Geschwister ordnen")}</Leiste>}
        </Gruppe>
      )}

      {!nurLesen && (
        <Knoepfe>
          {hinzu("partner", "Partner/in")}
          {hinzu("kind", "Kind")}
          {eltern[0] && hinzu("kind", "Geschwister", { person: eltern[0], familieId: person.elternFamilieId, geschwister: echt })}
        </Knoepfe>
      )}
      {familieOffen && <FamilieBearbeiten {...familieOffen} onZu={() => setzeFamilieOffen(undefined)} />}
      {pruefe && <VorschlagDialog person={echt} rolle={pruefe} onZu={() => setzePruefe(undefined)} onSelbst={() => setzeNeu({ art: pruefe })} />}
      {elternOffen && <ElternBearbeiten personId={person.id} onZu={() => setzeElternOffen(false)} onNeu={(art) => (setzeElternOffen(false), setzeNeu({ art, weitere: true }))} />}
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

function Gruppe({ titel, aktion, children }: { titel: string; aktion?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="font-sans font-semibold text-muted-foreground">{titel}</h3>
        {aktion}
      </div>
      <div className="-mx-2">{children}</div>
    </section>
  );
}

function Knoepfe({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2 empty:hidden">{children}</div>;
}

function Leiste({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-2 empty:hidden">{children}</div>;
}

/** Heirat, Scheidung und Notiz eines Paares in Worten. */
export function Paarangaben({ familie }: { familie: Familie }) {
  const { baum, gast } = useStand();
  const [frage, setzeFrage] = useState(false);
  const teile = (["heirat", "scheidung"] as const).flatMap((art) => {
    const e = ereignis(familie, art);
    if (!e) return [];
    const wann = [e.datum && zeigeDatum(e.datum), e.ort].filter(Boolean).join(" · ");
    return `${art === "heirat" ? "geheiratet" : "geschieden"}${wann ? ` ${wann}` : ""}`;
  });
  const fehlt = !gast && paarart(baum, familie) === "partner";
  if (familie.notiz) teile.push(familie.notiz);
  return (
    <>
      {fehlt && (
        <Button type="button" variant="ghost" className="ml-14 h-auto min-h-11 dicht:h-auto dicht:min-h-9 px-2 py-1 text-left font-normal whitespace-normal text-muted-foreground underline underline-offset-4" onClick={() => setzeFrage(true)}>
          keine Heirat eingetragen
        </Button>
      )}
      {teile.map((t) => <p key={t} className="px-2 pl-16 leading-snug whitespace-pre-line text-muted-foreground">{t}</p>)}
      {frage && <HeiratFrage familieId={familie.id} onZu={() => setzeFrage(false)} />}
    </>
  );
}
