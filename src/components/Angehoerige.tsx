import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { PersonenZeile } from "@/components/PersonenZeile";
import { PersonHinzufuegen } from "@/components/PersonHinzufuegen";
import { Button } from "@/components/ui/button";
import { elternVon, ereignis, familienVon, geschwisterVon, kinderVon, partnerIn } from "@/model/abfragen";
import { fehlendeEltern, type Verwandtschaft } from "@/model/bearbeiten";
import { zeigeDatum } from "@/model/datum";
import type { Familie, Geschlecht, Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

const nach = (g: Geschlecht, m: string, w: string, u: string) => (g === "m" ? m : g === "w" ? w : u);

/** Eltern, Partnerschaften mit Kindern und Geschwister, alles antippbar. */
export function Angehoerige({ person, kompakt }: { person: Person; kompakt?: boolean }) {
  const { baum } = useStand();
  const [neu, setzeNeu] = useState<Verwandtschaft>();
  const eltern = elternVon(baum, person);
  const familien = familienVon(baum, person);
  const geschwister = geschwisterVon(baum, person);
  const hinzu = (art: Verwandtschaft, text: string) => (
    <Button key={art} type="button" variant="outline" className="border-dashed border-input bg-card" onClick={() => setzeNeu(art)}>
      <Plus aria-hidden="true" />
      {text}
    </Button>
  );

  return (
    <div className="grid gap-5">
      {(eltern.length > 0 || !kompakt) && (
        <Gruppe titel="Eltern">
          {eltern.map((p) => (
            <PersonenZeile key={p.id} person={p} zusatz={nach(p.geschlecht, "Vater", "Mutter", "Elternteil")} />
          ))}
          {!kompakt && (
            <div className="px-2 pt-1"><Knoepfe>{fehlendeEltern(baum, person).map((art) => hinzu(art, art === "vater" ? "Vater" : "Mutter"))}</Knoepfe></div>
          )}
        </Gruppe>
      )}

      {familien.map((f) => {
        const partner = partnerIn(baum, f, person);
        const kinder = kinderVon(baum, f);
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
                  <li key={k.id}><PersonenZeile person={k} zusatz={nach(k.geschlecht, "Sohn", "Tochter", "Kind")} /></li>
                ))}
              </ul>
            )}
          </Gruppe>
        );
      })}

      {geschwister.length > 0 && (
        <Gruppe titel="Geschwister">
          {geschwister.map(({ person: g, halb }) => (
            <PersonenZeile
              key={g.id}
              person={g}
              zusatz={nach(g.geschlecht, halb ? "Halbbruder" : "Bruder", halb ? "Halbschwester" : "Schwester", halb ? "Halbgeschwister" : "Geschwister")}
            />
          ))}
        </Gruppe>
      )}

      {!kompakt && <Knoepfe>{hinzu("partner", "Partner/in")}{hinzu("kind", "Kind")}</Knoepfe>}
      {neu && <PersonHinzufuegen bezug={{ person, art: neu }} onZu={() => setzeNeu(undefined)} />}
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

function Paarangaben({ familie }: { familie: Familie }) {
  const teile = (["heirat", "scheidung"] as const).flatMap((art) => {
    const e = ereignis(familie, art);
    if (!e) return [];
    const wann = [e.datum && zeigeDatum(e.datum), e.ort].filter(Boolean).join(" · ");
    return `${art === "heirat" ? "geheiratet" : "geschieden"}${wann ? ` ${wann}` : ""}`;
  });
  return teile.map((t) => <p key={t} className="px-2 pl-16 leading-snug text-muted-foreground">{t}</p>);
}
