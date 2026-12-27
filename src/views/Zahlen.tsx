import { SlidersHorizontal } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Kasten } from "@/components/Kasten";
import { PersonenZeile } from "@/components/PersonenZeile";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useAusgeblendet, zeigeAbschnitt } from "@/lib/zahlenwahl";
import { kurzName, paarname } from "@/model/abfragen";
import { MONATE } from "@/model/datum";
import type { Familie, Person, Stammbaum } from "@/model/typen";
import { ohneVerborgene } from "@/model/verborgen";
import {
  aeltesteLebende, alterBeiHochzeit, alterJeJahrhundert, geburtstageJeMonat, groessteGeschwisterscharen, haeufigsteGeburtsorte, haeufigsteGeburtstage,
  haeufigsteNachnamen, haeufigsteVornamen, laengsteEhen, laengsteLeben, meisteNachkommen, rekorde, type Alt, type Namenszahl,
} from "@/model/zahlen";
import { useStand } from "@/stand/kontext";

interface Abschnitt {
  /** Steht im Speicher des Geräts, daher nicht umbenennen. */
  id: string;
  titel: string;
  inhalt: ReactNode;
}

/** Was sich über die ganze Familie zählen lässt. Abschnitte, für die Angaben fehlen, entfallen. */
export function Zahlen() {
  const { baum: ganzer } = useStand();
  // Wird gern auf Feiern gezeigt, daher wie beim Familienbuch.
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const abschnitte = useMemo(() => alleAbschnitte(baum), [baum]);
  const ausgeblendet = useAusgeblendet();
  const [anpassen, setzeAnpassen] = useState(false);
  const id = useId();
  const [personen, familien] = [Object.keys(baum.personen).length, Object.keys(baum.familien).length];
  const sichtbar = abschnitte.filter((a) => !ausgeblendet.has(a.id));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl">Familie in Zahlen</h1>
          <p className="mt-2 text-lg">{personen === 1 ? "1 Person" : `${personen} Personen`} · {familien === 1 ? "1 Familie" : `${familien} Familien`}</p>
        </div>
        {abschnitte.length > 0 && (
          <Button variant="outline" className="border-input bg-card" onClick={() => setzeAnpassen(true)}>
            <SlidersHorizontal aria-hidden="true" />
            Anpassen
          </Button>
        )}
      </div>
      {abschnitte.length === 0 && <p className="mt-6 text-lg">Dafür sind noch zu wenige Angaben eingetragen.</p>}
      {abschnitte.length > 0 && sichtbar.length === 0 && <p className="mt-6 text-lg">Alles ist ausgeblendet. Unter „Anpassen“ holst du es zurück.</p>}
      {/* Spalten statt Raster: Auch wenn etwas ausgeblendet ist, bleiben beide gleich lang. */}
      <div className="mt-6 gap-x-6 lg:columns-2">
        {sichtbar.map((a) => (
          <div key={a.id} className="break-inside-avoid pb-6 [&>section]:mt-0">
            <Kasten titel={a.titel}>{a.inhalt}</Kasten>
          </div>
        ))}
      </div>

      <Dialog open={anpassen} onOpenChange={setzeAnpassen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle className="text-2xl">Was soll hier stehen?</DialogTitle>
          <DialogDescription className="text-base">Gilt nur auf diesem Gerät.</DialogDescription>
          <ul>
            {abschnitte.map((a) => (
              <li key={a.id} className="border-b last:border-b-0">
                <label htmlFor={`${id}-${a.id}`} className="flex min-h-12 cursor-pointer items-center justify-between gap-4 text-lg kompakt:min-h-11">
                  {a.titel}
                  <Switch id={`${id}-${a.id}`} checked={!ausgeblendet.has(a.id)} onCheckedChange={(an) => zeigeAbschnitt(a.id, an)} />
                </label>
              </li>
            ))}
          </ul>
          <Button onClick={() => setzeAnpassen(false)}>Fertig</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function alleAbschnitte(baum: Stammbaum): Abschnitt[] {
  const lebende = aeltesteLebende(baum);
  const verstorbene = laengsteLeben(baum);
  const jahrhunderte = alterJeJahrhundert(baum);
  const ehen = laengsteEhen(baum);
  const hochzeiten = alterBeiHochzeit(baum);
  const { altersunterschied, vater, mehrlinge } = rekorde(baum);
  const scharen = groessteGeschwisterscharen(baum);
  const nachkommen = meisteNachkommen(baum);
  const [frauen, maenner] = [haeufigsteVornamen(baum, "w"), haeufigsteVornamen(baum, "m")];
  const meiste = Math.max(...[...frauen, ...maenner].map((n) => n.anzahl));
  const nachnamen = haeufigsteNachnamen(baum);
  const orte = haeufigsteGeburtsorte(baum);
  const monate = geburtstageJeMonat(baum);

  const liste: (Abschnitt | false)[] = [
    lebende.length > 0 && {
      id: "lebende", titel: "Älteste Lebende",
      inhalt: (
        <>
          <Rangliste liste={lebende} text={(a) => `${jahre(a)} alt`} />
          <Hinweis>Wessen Todestag nicht eingetragen ist, zählt hier als lebend.</Hinweis>
        </>
      ),
    },
    verstorbene.length > 0 && {
      id: "leben", titel: "Die längsten Leben",
      inhalt: <Rangliste liste={verstorbene} text={(a) => `wurde ${jahre(a)} alt`} />,
    },
    jahrhunderte.length > 0 && {
      id: "alter", titel: "Wie alt man wurde",
      inhalt: (
        <>
          <p className="mb-3">Durchschnittliches Alter beim Tod</p>
          <ul className="grid gap-4">
            {jahrhunderte.map(({ jahrhundert, schnitt, anzahl }) => (
              <li key={jahrhundert}>
                <p className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-semibold">{jahrhundert}. Jahrhundert</span>
                  <span>{schnitt} Jahre <span className="text-muted-foreground">· {anzahl} Personen</span></span>
                </p>
                {/* Hundert Jahre sind die ganze Breite. */}
                <Balken anteil={schnitt / 100} />
              </li>
            ))}
          </ul>
          <Hinweis>Gezählt wird, wer in diesem Jahrhundert starb und dessen Alter bekannt ist. Früh verstorbene Kinder senken den Schnitt; oft sind sie gar nicht eingetragen.</Hinweis>
        </>
      ),
    },
    ehen.length > 0 && {
      id: "ehen", titel: "Längste Ehen",
      inhalt: (
        <>
          <ol className="grid gap-3">
            {ehen.map((e) => (
              <Rang key={e.familie.id} zahl={e.jahre} hoch>
                <Paar hoch baum={baum} familie={e.familie} />
                <p className="-mt-1.5 text-muted-foreground">{e.besteht ? `seit ${jahre(e, true)} verheiratet` : `${jahre(e)} verheiratet`}</p>
              </Rang>
            ))}
          </ol>
          {ehen.some((e) => e.besteht) && <Hinweis>„Seit“ steht dort, wo bei beiden kein Todestag eingetragen ist.</Hinweis>}
        </>
      ),
    },
    hochzeiten.length > 0 && {
      id: "hochzeit", titel: "Alter bei der Hochzeit",
      inhalt: (
        <>
          <table className="w-full text-left">
            <caption className="sr-only">Durchschnittliches Alter bei der Hochzeit</caption>
            <thead className="text-muted-foreground">
              <tr className="border-b">
                {["Hochzeit", "Frauen", "Männer"].map((t, i) => <th key={t} scope="col" className={i ? "py-1.5 text-right font-semibold" : "py-1.5 font-semibold"}>{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {hochzeiten.map((h) => (
                <tr key={h.zeit} className="border-b last:border-b-0">
                  <th scope="row" className="py-2 font-normal">{h.zeit} <span className="text-muted-foreground">· {h.anzahl} {h.anzahl === 1 ? "Paar" : "Paare"}</span></th>
                  <td className="text-right text-lg font-semibold">{h.frauen ?? "–"}</td>
                  <td className="text-right text-lg font-semibold">{h.maenner ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Hinweis>Im Durchschnitt, in Jahren. Zweite Hochzeiten zählen mit.</Hinweis>
        </>
      ),
    },
    (!!altersunterschied || !!vater || mehrlinge.length > 0) && {
      id: "rekorde", titel: "Kleine Rekorde",
      inhalt: (
        <dl className="grid gap-4 [&_dt]:font-semibold [&_dt]:text-muted-foreground">
          {altersunterschied && (
            <div>
              <dt>Größter Altersunterschied</dt>
              <dd>{jahre(altersunterschied)} · <Paar baum={baum} familie={altersunterschied.familie} /></dd>
            </div>
          )}
          {vater && (
            <div>
              <dt>Ältester Vater</dt>
              <dd><Name person={vater.person} /> war {jahre(vater)} alt, als <Name person={vater.kind} nurVorname /> zur Welt kam.</dd>
            </div>
          )}
          {mehrlinge.length > 0 && (
            <div>
              <dt>Zwillinge{mehrlinge.some((m) => m.length > 2) && " und Mehrlinge"}</dt>
              {mehrlinge.map((m) => <dd key={m[0]!.id}><Namen personen={m} /></dd>)}
            </div>
          )}
        </dl>
      ),
    },
    scharen.length > 0 && {
      id: "geschwister", titel: "Größte Geschwisterschar",
      inhalt: (
        <ol className="grid gap-4">
          {scharen.map(({ familie, kinder }) => (
            <Rang key={familie.id} zahl={kinder.length}>
              <h3 className="font-serif text-lg leading-snug font-semibold">
                <span className="sr-only">Geschwister, </span>{paarname(baum, familie.id) ? `Kinder von ${paarname(baum, familie.id)}` : "Eltern nicht bekannt"}
              </h3>
              <ul className="-mx-2 flex flex-wrap">
                {kinder.map((k) => (
                  <li key={k.id}>
                    <Link to={`/person/${k.id}`} className="flex min-h-11 items-center rounded-md px-2 underline underline-offset-4 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring">{k.vorname || kurzName(k)}</Link>
                  </li>
                ))}
              </ul>
            </Rang>
          ))}
        </ol>
      ),
    },
    nachkommen.length > 0 && {
      id: "nachkommen", titel: "Meiste Nachkommen",
      inhalt: (
        <>
          <ol className="grid gap-3">
            {nachkommen.map(({ personen, anzahl }) => (
              <Rang key={personen[0]!.id} zahl={anzahl} hoch><Namen hoch personen={personen} /><p className="-mt-1.5 text-muted-foreground">Nachkommen im Stammbaum</p></Rang>
            ))}
          </ol>
          <Hinweis>Kinder, Enkel und alle weiteren. Je Linie steht hier nur, wer am weitesten vorn ist.</Hinweis>
        </>
      ),
    },
    frauen.length + maenner.length > 0 && {
      id: "vornamen", titel: "Häufigste Vornamen",
      inhalt: (
        <>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <Namensliste titel="Frauen" namen={frauen} meiste={meiste} />
            <Namensliste titel="Männer" namen={maenner} meiste={meiste} />
          </div>
          <Hinweis>Bei mehreren Vornamen zählt der erste.</Hinweis>
        </>
      ),
    },
    nachnamen.length > 0 && {
      id: "nachnamen", titel: "Häufigste Nachnamen",
      inhalt: <><Namensliste namen={nachnamen} meiste={nachnamen[0]!.anzahl} /><Hinweis>Verschiedene Schreibweisen zählen getrennt.</Hinweis></>,
    },
    orte.length > 0 && {
      id: "orte", titel: "Häufigste Geburtsorte",
      inhalt: <Namensliste namen={orte} meiste={orte[0]!.anzahl} />,
    },
    monate.length > 0 && {
      id: "geburtstage", titel: "Geburtstage nach Monat",
      inhalt: (
        <>
          <ul className="grid gap-1.5">
            {monate.map((anzahl, i) => (
              <li key={MONATE[i]} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2">
                <span>{MONATE[i]}</span>
                <Balken anteil={anzahl / Math.max(...monate)} />
                <span className="text-right font-semibold">{anzahl}</span>
              </li>
            ))}
          </ul>
          {haeufigsteGeburtstage(baum).map(({ m, t, personen }) => (
            <p key={`${m}.${t}`} className="mt-4">
              <span className="font-semibold">Am {t}. {MONATE[m - 1]} haben {personen.length} Personen Geburtstag:</span> <Namen personen={personen} />
            </p>
          ))}
        </>
      ),
    },
  ];
  return liste.filter((a) => !!a);
}

/** `wem`: nach „seit“, also „seit 40 Jahren“. */
const jahre = ({ jahre: j, ungefaehr }: Pick<Alt, "jahre" | "ungefaehr">, wem = false) => `${ungefaehr ? "etwa " : ""}${j === 1 ? (wem ? "einem Jahr" : "1 Jahr") : `${j} Jahre${wem ? "n" : ""}`}`;

function Rangliste({ liste, text }: { liste: Alt[]; text: (a: Alt) => string }) {
  return <ol className="-mx-2">{liste.map((a) => <li key={a.person.id}><PersonenZeile person={a.person} zusatz={text(a)} /></li>)}</ol>;
}

/** Große Zahl links, daneben, wozu sie gehört. `hoch`: Daneben beginnt eine Zeile zum Antippen. */
function Rang({ zahl, hoch, children }: { zahl: number; hoch?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className={cn("min-w-12 shrink-0 text-center font-serif text-4xl font-semibold text-primary", hoch ? "leading-11" : "leading-none")}>{zahl}</span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

/** Im Fließtext ohne eigene Höhe, die Zeilen stehen dafür weiter auseinander; `hoch` in Listen, gut mit dem Finger zu treffen. */
function Name({ person, nurVorname, hoch }: { person: Person; nurVorname?: boolean; hoch?: boolean }) {
  return (
    <Link to={`/person/${person.id}`} className={cn("rounded-sm font-medium underline underline-offset-4 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring", hoch ? "inline-flex min-h-11 items-center" : "leading-8")}>
      {(nurVorname && person.vorname) || kurzName(person)}
    </Link>
  );
}

function Namen({ personen, hoch }: { personen: Person[]; hoch?: boolean }) {
  return <>{personen.map((p, i) => <span key={p.id}>{i > 0 && (i === personen.length - 1 ? " und " : ", ")}<Name person={p} hoch={hoch} /></span>)}</>;
}

const Paar = ({ baum, familie, hoch }: { baum: Stammbaum; familie: Familie; hoch?: boolean }) => <Namen hoch={hoch} personen={[familie.partner1Id, familie.partner2Id].flatMap((id) => baum.personen[id ?? ""] ?? [])} />;

function Namensliste({ titel, namen, meiste }: { titel?: string; namen: Namenszahl[]; meiste: number }) {
  if (!namen.length) return null;
  return (
    <section>
      {titel && <h3 className="mb-2 font-sans font-semibold text-muted-foreground">{titel}</h3>}
      <ul className="grid gap-2.5">
        {namen.map(({ name, anzahl }) => (
          <li key={name}>
            <p className="flex justify-between gap-3"><span className="min-w-0 wrap-break-word">{name}</span><span className="font-semibold">{anzahl}</span></p>
            <Balken anteil={anzahl / meiste} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Nur zum Vergleichen mit einem Blick; die Zahl steht immer daneben. */
function Balken({ anteil }: { anteil: number }) {
  return (
    <div aria-hidden="true" className="mt-1 h-2.5 rounded-r bg-muted">
      <div className="h-full min-w-1 rounded-r bg-primary" style={{ width: `${Math.min(100, anteil * 100)}%` }} />
    </div>
  );
}

const Hinweis = ({ children }: { children: ReactNode }) => <p className="mt-4 leading-snug text-muted-foreground">{children}</p>;
