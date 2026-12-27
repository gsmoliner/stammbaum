import { Pencil, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ElternBearbeiten } from "@/components/ElternBearbeiten";
import { FamilieBearbeiten } from "@/components/FamilieBearbeiten";
import { HeiratFrage } from "@/components/HeiratFrage";
import { VorschlagDialog, Vorschlagsinhalt } from "@/components/Lueckenvorschlag";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen, type Bezug } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { useLueckenvorschlaege } from "@/lib/lueckenvorschlaege";
import { useBaumsicht } from "@/lib/baumsicht";
import { alleKinderVon, elternVon, ereignis, familienVon, geschwisterVon, paarart, partnerIn, weitereElternVon } from "@/model/abfragen";
import { fehlendeEltern, type Verwandtschaft } from "@/model/bearbeiten";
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
  const [neu, setzeNeu] = useState<Omit<Bezug, "person">>();
  const [elternOffen, setzeElternOffen] = useState(false);
  const [pruefe, setzePruefe] = useState<Elternrolle>();
  const vorschlaege = useLueckenvorschlaege().get(person.id);
  const [familieOffen, setzeFamilieOffen] = useState<string>();
  const eltern = elternVon(baum, person);
  const weitereEltern = weitereElternVon(baum, person);
  const familien = familienVon(baum, person);
  const geschwister = geschwisterVon(baum, person);
  const hinzu = (art: Verwandtschaft, text: string) => (
    <Button key={art} type="button" variant="outline" className="border-dashed border-input bg-card" onClick={() => setzeNeu({ art })}>
      <Plus aria-hidden="true" />
      {text}
    </Button>
  );

  const aendern = (familieId: string, text: string) =>
    !nurLesen && (
      <Button type="button" variant="ghost" className="mt-1 px-2 text-primary" onClick={() => setzeFamilieOffen(familieId)}>
        <Pencil aria-hidden="true" />
        {text}
      </Button>
    );

  return (
    <div className="grid gap-5">
      {(eltern.length > 0 || vorschlaege || !nurLesen) && (
        <Gruppe titel="Eltern">
          {eltern.map((p) => (
            <PersonenZeile key={p.id} person={p} zusatz={mitUnklarem(elternwort(person, p), person, p)} />
          ))}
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
          {eltern.length > 0 && aendern(person.elternFamilieId!, "Ehe der Eltern, Geschwister")}
          {eltern.length > 0 && !nurLesen && (
            <Button type="button" variant="ghost" className="h-auto min-h-11 dicht:h-auto dicht:min-h-9 px-2 py-1 text-left whitespace-normal text-primary" onClick={() => setzeElternOffen(true)}>
              <Pencil aria-hidden="true" />
              Leiblich, adoptiv, Stief- oder Pflegeeltern
            </Button>
          )}
        </Gruppe>
      )}

      {weitereEltern.length > 0 && (
        <Gruppe titel={titelWeitereEltern(baum, person)}>
          {weitereEltern.map((p) => <PersonenZeile key={p.id} person={p} zusatz={mitUnklarem(elternwort(person, p), person, p)} />)}
          {aendern(person.weitereElternFamilieId!, weitereEltern.length > 1 ? "Ehe dieser Eltern" : "Ehe, Kinder, Notiz")}
        </Gruppe>
      )}

      {familien.map((f) => {
        const partner = partnerIn(baum, f, person);
        const kinder = alleKinderVon(baum, f);
        return (
          <Gruppe key={f.id} titel={partner ? "Partnerschaft" : "Kinder"}>
            {partner && (
              <>
                <PersonenZeile person={partner} zusatz={nach(partner.geschlecht, "Partner", "Partnerin", "Partner/in")} />
                <Paarangaben familie={f} />
              </>
            )}
            {kinder.length > 0 && (
              <ul className={partner ? "mt-1 ml-5 border-l-2 border-border pl-3" : undefined}>
                {kinder.map((k) => (
                  <li key={k.id}><PersonenZeile person={k} zusatz={mitUnklarem(kindwort(k, person), k, person)} /></li>
                ))}
              </ul>
            )}
            {aendern(f.id, partner ? "Heirat, Kinder, Notiz" : "Kinder, Notiz")}
          </Gruppe>
        );
      })}

      {geschwister.length > 0 && (
        <Gruppe titel="Geschwister">
          {geschwister.map((g) => <PersonenZeile key={g.person.id} person={g.person} zusatz={geschwisterwort(g)} />)}
        </Gruppe>
      )}

      {!nurLesen && <Knoepfe>{hinzu("partner", "Partner/in")}{hinzu("kind", "Kind")}</Knoepfe>}
      {familieOffen && <FamilieBearbeiten familieId={familieOffen} onZu={() => setzeFamilieOffen(undefined)} />}
      {pruefe && <VorschlagDialog person={echt} rolle={pruefe} onZu={() => setzePruefe(undefined)} onSelbst={() => setzeNeu({ art: pruefe })} />}
      {elternOffen && <ElternBearbeiten personId={person.id} onZu={() => setzeElternOffen(false)} onNeu={(art) => (setzeElternOffen(false), setzeNeu({ art, weitere: true }))} />}
      {neu && <PersonHinzufuegen bezug={{ person: echt, ...neu }} onZu={() => setzeNeu(undefined)} />}
    </div>
  );
}

function Gruppe({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 font-sans font-semibold text-muted-foreground">{titel}</h3>
      <div className="-mx-2">{children}</div>
    </section>
  );
}

function Knoepfe({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2 empty:hidden">{children}</div>;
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
