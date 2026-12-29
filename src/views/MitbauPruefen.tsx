import { Check } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { Kaestchen, Linien, Paare } from "@/components/Baumteile";
import { Kasten } from "@/components/Kasten";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Vertrauter } from "@/drive/ergaenzungen";
import { zeichne } from "@/lib/fremdbilder";
import { useSchmal } from "@/lib/schmal";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { beitragszeilen } from "@/model/beitrag";
import { berechneGesamtbild } from "@/model/gesamtlayout";
import { laufe, moegliche, umgebung, vorgewaehlt, zusammengefasst, type Entscheidung, type Punkt, type Sendung } from "@/model/mitbau";
import type { Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Was jemand über seinen Mitbau-Link geschickt hat: Neues auf einmal abnicken, Geändertes einzeln. */
export function MitbauPruefen() {
  const { id = "" } = useParams();
  const { drive } = useStand();
  const vertrauter = drive?.ergaenzungen.vertraute.find((v) => v.id === id);
  // Der Name bleibt stehen, wenn alles durchgesehen ist.
  const [name, setzeName] = useState(vertrauter?.name);
  if (vertrauter && vertrauter.name !== name) setzeName(vertrauter.name);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold wrap-break-word sm:text-4xl">{name ? `Neu von ${name}` : "Neu vom Mitbauen"}</h1>
      {vertrauter ? <Durchsicht vertrauter={vertrauter} /> : (
        <>
          <p role="status" className="mt-3 text-lg">{name ? "Alles durchgesehen." : "Hier wartet gerade nichts."}</p>
          <Button asChild className="mt-4"><Link to={name ? "/baum" : "/ergaenzungen"}>{name ? "Zum Stammbaum" : "Zu den Ergänzungen"}</Link></Button>
        </>
      )}
    </div>
  );
}

function Durchsicht({ vertrauter: { id, name, gleich, sendungen, fotos: roh } }: { vertrauter: Vertrauter }) {
  const { baum, fotos, aendere, urheber, drive } = useStand();
  const [wahl, setzeWahl] = useState<Record<string, string>>({});
  /** Nur, was vom Vorgewählten abweicht. */
  const [haken, setzeHaken] = useState<Record<string, boolean>>({});
  const [wartet, setzeWartet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const [ablehnen, setzeAblehnen] = useState(false);
  const lauf = useMemo(() => laufe(baum, sendungen, { gleich, wahl }), [baum, sendungen, gleich, wahl]);
  const { punkte, verwaist } = lauf;
  const an = new Set(punkte.filter((p) => haken[p.id] ?? vorgewaehlt(p)).map((p) => p.id));
  const geht = moegliche(punkte, an);
  const bilder = useBilder(punkte, roh);
  // Ein Foto, das sich nicht zeichnen lässt, kann man auch nicht übernehmen.
  const genommen = punkte.filter((p) => p.art !== "nachricht" && geht.has(p.id) && (!p.foto || bilder.get(p.id)));
  const uebrig = punkte.filter((p) => p.art !== "nachricht" && !genommen.includes(p));
  const umgestellt = punkte.some((p) => p.id in wahl || (haken[p.id] ?? vorgewaehlt(p)) !== vorgewaehlt(p));

  /** Merkt Entscheidungen; ein Brief ist fertig, wenn danach nichts mehr darin offen ist. */
  const merke = async (neu: Punkt[], was: Entscheidung, danach: Stammbaum, dazu: Record<string, string> = {}, ohnePlatz: Sendung[] = [], neuigkeiten: Parameters<typeof beiPerson>[0] = []) => {
    const entschieden: Record<string, Record<string, Entscheidung>> = {};
    for (const p of neu) (entschieden[p.brief] ??= {})[p.lokal] = was;
    for (const s of ohnePlatz) entschieden[s.brief] = { alles: "nein" };
    const nachher = laufe(danach, sendungen.map((s) => ({ ...s, entschieden: { ...s.entschieden, ...entschieden[s.brief] } })), { gleich: { ...gleich, ...dazu } });
    // Hochzeit und Fotos liegen in einem eigenen Brief: Mit der Person abgelehnt, haben sie keinen Platz mehr, sind aber auch entschieden.
    const mitEntschieden = (brief: string) => { const seine = punkte.filter((p) => p.brief === brief); return seine.length > 0 && seine.every((p) => neu.includes(p)); };
    const offen = new Set([...nachher.punkte, ...nachher.verwaist.filter((s) => !mitEntschieden(s.brief))].map((p) => p.brief));
    const fertig = sendungen.map((s) => s.brief).filter((b) => !offen.has(b) || ohnePlatz.some((s) => s.brief === b));
    await drive!.ergaenzungen.entscheide(id, { entschieden, fertig, gleich: dazu, neuigkeiten: beiPerson(neuigkeiten, name) });
  };
  const tu = async (arbeit: () => Promise<void>) => {
    setzeWartet(true);
    setzeFehler("");
    let geklappt = true;
    try {
      await arbeit();
    } catch {
      geklappt = false;
      setzeFehler("Google Drive ist gerade nicht erreichbar. Es hat sich nichts geändert, bitte versuche es noch einmal.");
    }
    setzeWartet(false);
    return geklappt;
  };
  const uebernimm = () =>
    tu(async () => {
      const regeln = {
        gleich, nimm: new Set(genommen.map((p) => p.id)),
        wahl: Object.fromEntries(genommen.flatMap((p) => (p.ziel ? [[p.id, p.ziel]] : []))),
      };
      const neue = genommen.flatMap((p) => (p.foto ? [{ id: p.foto.id, klein: bilder.get(p.id)!.blob, name: `${p.bei}.jpg` }] : []));
      await fotos.lege(neue.map((n) => ({ id: n.id, klein: n.klein, offen: true, original: { daten: n.klein, name: n.name } })));
      const danach = laufe(baum, sendungen, { ...regeln, wer: urheber() });
      const dazu = Object.fromEntries(Object.entries(danach.gleich).filter(([von]) => !(von in gleich)));
      await merke(genommen, "ja", danach.baum, dazu, [], genommen);
      // Erst jetzt: Bräche es vorher ab, wäre das Übernommene im Stammbaum, der Brief aber nie erledigt.
      aendere(`Von ${name} übernommen: ${zusammengefasst(genommen)}`, (stand, wer) => laufe(stand, sendungen, { ...regeln, wer }).baum);
      setzeHaken({});
    });

  const { frage } = useVerlassensfrage(
    umgestellt, `Was du ausgewählt hast, ist noch nicht übernommen. Die Einträge von ${name} bleiben unter „Ergänzungen“.`,
    genommen.length && !wartet ? { wort: "Übernehmen", tu: uebernimm } : undefined,
  );

  const gruppen = nachPerson(punkte.filter((p) => p.art === "person" ? !p.aehnliche.length : p.art === "neu" || p.art === "foto"));
  const aehnliche = punkte.filter((p) => p.art === "person" && p.aehnliche.length > 0);
  const geaenderte = punkte.filter((p) => p.art === "geaendert");
  const nachrichten = punkte.filter((p) => p.art === "nachricht");
  const zeile = (p: Punkt, mitName = false) => (
    <Zeile
      key={p.id} punkt={p} mitName={mitName} an={geht.has(p.id)} bild={p.foto && bilder.get(p.id)?.adresse}
      fehlt={p.braucht.map((b) => punkte.find((x) => x.id === b)).find((x) => x && !geht.has(x.id))}
      onAn={() => setzeHaken({ ...haken, [p.id]: !an.has(p.id) })}
      onZiel={(z) => { setzeWahl({ ...wahl, [p.id]: z }); setzeHaken({ ...haken, [p.id]: true }); }}
    />
  );
  if (!punkte.length && !verwaist.length) {
    return (
      <>
        <p role="status" className="mt-3 text-lg">Was {name} geschickt hat, steht schon alles im Stammbaum.</p>
        <Button className="mt-4" disabled={wartet} onClick={() => void tu(() => merke([], "ja", baum))}><Check aria-hidden="true" />Erledigt</Button>
        <p role="alert" className="mt-3 font-medium text-destructive empty:hidden">{fehler}</p>
      </>
    );
  }
  return (
    <>
      {frage}
      <p className="mt-2 text-lg">{zusammengefasst(punkte, verwaist.length)}. In den Stammbaum kommt nur, was du übernimmst.</p>
      {lauf.neue.size > 0 && <KleinerBaum baum={lauf.baum} neue={lauf.neue} punkte={punkte} />}
      {gruppen.length > 0 && (
        <Kasten titel="Neu">
          <p className="mb-1 text-muted-foreground">Alles ist schon angehakt. Nimm den Haken weg, wo etwas nicht stimmt.</p>
          <div className="divide-y">
            {gruppen.map(({ schluessel, titel, punkte: seine }) => (
              <section key={schluessel} aria-label={titel} className="py-2">
                {seine[0]!.art !== "person" && <h3 className="pt-1 font-serif text-lg font-semibold">{titel}</h3>}
                <ul>{seine.map((p) => zeile(p))}</ul>
              </section>
            ))}
          </div>
        </Kasten>
      )}
      {aehnliche.length > 0 && (
        <Kasten titel="Vielleicht schon im Stammbaum">
          <p className="mb-1">Diese Personen sehen jemandem ähnlich. Bitte wähle aus und hake sie dann an.</p>
          <ul className="divide-y">{aehnliche.map((p) => zeile(p))}</ul>
        </Kasten>
      )}
      {geaenderte.length > 0 && (
        <Kasten titel="Geändert">
          <p className="mb-1">Hier steht schon etwas anderes. Hake einzeln an, was gelten soll.</p>
          <ul className="divide-y">{geaenderte.map((p) => zeile(p, true))}</ul>
        </Kasten>
      )}
      {nachrichten.length > 0 && (
        <Kasten titel={nachrichten.length === 1 ? "Nachricht" : "Nachrichten"}>
          <ul className="divide-y">
            {nachrichten.map((p) => (
              <li key={p.id} className="py-2">
                <p className="text-muted-foreground">Zu {baum.personen[p.personId] ? <Link to={`/person/${p.personId}`} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{p.bei}</Link> : p.bei}</p>
                <p className="whitespace-pre-line wrap-break-word">{p.text}</p>
                {p.woher && <p className="text-muted-foreground">Woher: {p.woher}</p>}
                <Button variant="outline" className="mt-2" disabled={wartet} onClick={() => void tu(() => merke([p], "ja", baum))}>Gelesen</Button>
              </li>
            ))}
          </ul>
        </Kasten>
      )}
      {verwaist.length > 0 && (
        <Kasten titel="Ohne Platz im Stammbaum">
          <p>Das gehört zu jemandem, der nicht oder nicht mehr im Stammbaum steht.</p>
          <ul className="mt-2 divide-y">
            {verwaist.map((s) => <li key={s.brief} className="py-2">{beitragszeilen(undefined, s).map((z, i) => <p key={i} className="wrap-break-word">{z}</p>)}{s.angaben.fotos.length > 0 && <p>{s.angaben.fotos.length === 1 ? "1 Foto" : `${s.angaben.fotos.length} Fotos`}</p>}</li>)}
          </ul>
          <Button variant="outline" className="mt-2" disabled={wartet} onClick={() => void tu(() => merke([], "nein", baum, {}, verwaist))}>Weglegen</Button>
        </Kasten>
      )}
      {uebrig.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-x-3">
          <p className="text-muted-foreground">Was du nicht anhakst, bleibt hier liegen, bis du es übernimmst oder ablehnst.</p>
          <Button variant="outline" disabled={wartet} onClick={() => setzeAblehnen(true)}>Rest ablehnen</Button>
        </div>
      )}
      <div className="sticky bottom-[calc(var(--reiter)+0.5rem)] z-10 mt-6 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3 shadow-lg lg:bottom-4">
        <Button size="lg" disabled={wartet || !genommen.length} onClick={() => void uebernimm()}>
          <Check aria-hidden="true" />{wartet ? "Bitte warten …" : genommen.length ? `${zusammengefasst(genommen)} übernehmen` : "Nichts angehakt"}
        </Button>
        <p role="alert" className="font-medium text-destructive empty:hidden">{fehler}</p>
      </div>
      <AlertDialog open={ablehnen} onOpenChange={setzeAblehnen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nicht Angehaktes ablehnen?</AlertDialogTitle>
            <AlertDialogDescription>{zusammengefasst(uebrig)}. Das kommt nicht in den Stammbaum. Unter „Ergänzungen“ kannst du es dir noch 30 Tage lang wieder vorlegen lassen.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void tu(() => merke(uebrig, "nein", baum))}>Ablehnen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Für „Neu in der Familie“: je Person ein Eintrag, sonst verdrängte ein neuer Zweig alles andere. Ausgeblendete bleiben ungenannt. */
function beiPerson(punkte: Punkt[], von: string) {
  const zeit = new Date().toISOString();
  const je = new Map<string, { zeit: string; von: string; personId: string; was: string[]; brief: string }>();
  for (const p of punkte) {
    if (p.vertraulich) continue;
    const n = je.get(p.personId) ?? { zeit, von, personId: p.personId, was: [], brief: p.brief };
    if (!n.was.includes(p.titel)) n.was.push(p.titel);
    je.set(p.personId, n);
  }
  // Je Brief gibt es nur einen Vermerk; ein Brief betrifft immer nur eine Person.
  return [...je.values()];
}

/** Neue Personen stehen als eigene Gruppe da, samt allem, was zu ihnen gehört. */
function nachPerson(punkte: Punkt[]) {
  const gruppen = new Map<string, { schluessel: string; titel: string; punkte: Punkt[] }>();
  for (const p of punkte) {
    const schluessel = (p.art === "person" && p.neuId) || p.personId;
    const g = gruppen.get(schluessel) ?? { schluessel, titel: p.art === "person" ? p.text : p.bei, punkte: [] };
    if (p.art === "person") g.punkte.unshift(p);
    else g.punkte.push(p);
    gruppen.set(schluessel, g);
  }
  return [...gruppen.values()];
}

/** Neu gezeichnete Bilder, je Punkt eines. */
function useBilder(punkte: Punkt[], roh: Vertrauter["fotos"]) {
  const [bilder, setzeBilder] = useState<ReadonlyMap<string, { blob: Blob; adresse: string } | undefined>>(new Map());
  const begonnen = useRef(new Set<string>());
  useEffect(() => {
    for (const p of punkte) {
      const blob = p.foto && roh.get(p.brief)?.get(p.foto.imBrief);
      if (!blob || begonnen.current.has(p.id)) continue;
      begonnen.current.add(p.id);
      void zeichne(new Map([[p.id, blob]])).then(([bild]) => setzeBilder((alt) => new Map(alt).set(p.id, bild)));
    }
  }, [punkte, roh]);
  return bilder;
}

interface ZeileProps {
  punkt: Punkt;
  /** Bei wem, wo keine Überschrift es sagt. */
  mitName: boolean;
  an: boolean;
  bild?: string;
  /** Muss zuerst angehakt sein. */
  fehlt?: Punkt;
  onAn: () => void;
  onZiel: (ziel: string) => void;
}

const zeilenId = (p: Punkt) => `punkt-${p.id.replace(" ", "-")}`;

function Zeile({ punkt: p, mitName, an, bild, fehlt, onAn, onZiel }: ZeileProps) {
  const titel = p.art === "person" ? `${p.titel} von ${p.bei}` : mitName ? `${p.titel} von ${p.bei}` : p.titel;
  const mehrereFamilien = p.ziele.filter((z) => z.wert.startsWith("neu:")).length > 1;
  return (
    <li id={zeilenId(p)} className="scroll-mt-20 py-2">
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={an} disabled={!!p.unmoeglich || !!fehlt} onChange={onAn} />
        <span className="min-w-0 leading-snug">
          {p.art === "person" ? (
            <><span className="block font-serif text-lg font-semibold wrap-break-word">{p.text}</span><span className="block text-muted-foreground">{titel}</span></>
          ) : p.art === "geaendert" ? (
            <>
              <span className="block text-muted-foreground">{titel}</span>
              <span className="mt-1 grid gap-1 sm:grid-cols-2 sm:gap-4">
                <span className="wrap-break-word"><span className="block text-muted-foreground">Jetzt</span><span className="line-clamp-6 whitespace-pre-line">{p.alt}</span></span>
                <span className="wrap-break-word"><span className="block text-muted-foreground">{p.lokal === "geschichte" ? "Kommt dahinter dazu" : "Neu"}</span><strong className="whitespace-pre-line">{p.text}</strong></span>
              </span>
            </>
          ) : (
            <><span className="text-muted-foreground">{titel}</span>{p.text && <span className="font-medium whitespace-pre-line wrap-break-word">{": "}{p.text}</span>}</>
          )}
        </span>
      </label>
      {p.foto && (bild ? <img src={bild} alt={`Foto von ${p.bei}`} className="mt-2 ml-8 h-36 max-w-[calc(100%-2rem)] rounded-lg border object-cover" /> : <p className="ml-8 text-muted-foreground">Bild wird geladen …</p>)}
      <div className="ml-8 leading-snug wrap-break-word">
        {p.woher && p.art !== "foto" && <p className="text-muted-foreground">Woher: {p.woher}</p>}
        {p.vertraulich && <p className="whitespace-pre-line">Vertraulich: {p.vertraulich} <span className="text-muted-foreground">Gäste sehen diese Person deshalb nicht; das lässt sich später unter „Bearbeiten“ ändern.</span></p>}
        {p.unmoeglich && <p className="font-medium">Das passt so nicht in den Stammbaum, etwa weil schon zwei Eltern eingetragen sind.</p>}
        {fehlt && !p.unmoeglich && <p className="text-muted-foreground">Geht erst, wenn „{fehlt.art === "person" ? fehlt.text : fehlt.titel}“ angehakt ist.</p>}
        {p.aehnliche.length > 0 && (
          <p className="my-1 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">
            Schon da: {p.aehnliche.map((a) => [kurzName(a), lebensjahre(a)].filter(Boolean).join(", ")).join(" · ")}
          </p>
        )}
        {(p.aehnliche.length > 0 || mehrereFamilien || p.unklar) && p.ziele.length > 1 && (
          <NativeSelect aria-label={`${p.text} eintragen als`} value={p.ziel} onChange={(e) => onZiel(e.target.value)}>
            {p.ziele.map((z) => <NativeSelectOption key={z.wert} value={z.wert}>{z.name}</NativeSelectOption>)}
          </NativeSelect>
        )}
      </div>
    </li>
  );
}

/** Größer als im Überblick, damit man Namen lesen kann; Breites lässt sich schieben. */
const MASSSTAB = 0.8;
/** Am Handy kleiner, wenn dadurch mehr oder alles zu sehen ist; darunter wären Namen nicht mehr zu lesen. */
const KLEINSTER = 0.55;
const HANDYBREITE = 300;

function KleinerBaum({ baum, neue, punkte }: { baum: Stammbaum; neue: ReadonlyMap<string, string>; punkte: Punkt[] }) {
  const { teil, bild } = useMemo(() => {
    const teil = umgebung(baum, new Set(neue.keys()));
    return { teil, bild: berechneGesamtbild(teil) };
  }, [baum, neue]);
  const flaeche = useRef<HTMLDivElement>(null);
  const { rahmen } = bild;
  const schmal = useSchmal();
  const massstab = schmal ? Math.min(MASSSTAB, Math.max(KLEINSTER, HANDYBREITE / rahmen.breite)) : MASSSTAB;
  // Ein großer Zweig passt nicht ganz hinein: beim ersten Neuen beginnen statt in einer leeren Ecke.
  const anfang = bild.kaesten.find((k) => k.personId === [...neue.keys()][0]);
  const [mitteX, mitteY] = anfang ? [(anfang.x - rahmen.x) * massstab, (anfang.y - rahmen.y) * massstab] : [0, 0];
  useLayoutEffect(() => {
    const el = flaeche.current!;
    el.scrollTo(mitteX - el.clientWidth / 2, mitteY - el.clientHeight / 2);
  }, [mitteX, mitteY]);
  const zeige = (personId: string): ReactNode => {
    const p = punkte.find((x) => x.neuId === personId);
    const ziel = p && document.getElementById(zeilenId(p));
    ziel?.scrollIntoView({ block: "center" });
    ziel?.querySelector("input")?.focus({ preventScroll: true });
    return null;
  };
  return (
    <figure className="mt-5">
      <div ref={flaeche} role="group" aria-label="Der neue Teil des Stammbaums" tabIndex={0} className="overflow-auto rounded-xl border border-baumlinie/50 bg-baumflaeche p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring max-h-[60dvh]">
        <div className="relative mx-auto" style={{ width: rahmen.breite * massstab, height: rahmen.hoehe * massstab }}>
          <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${massstab}) translate(${-rahmen.x}px, ${-rahmen.y}px)` }}>
            <Linien bild={bild} />
            {bild.kaesten.map((k) => (
              <Kaestchen
                key={k.schluessel} klein ohneWohnort kasten={k} person={teil.personen[k.personId]!} gewaehlt={false} neu={neue.has(k.personId)}
                onKlick={() => zeige(k.personId)} onFokus={() => {}}
              />
            ))}
            <Paare bild={bild} nurLesen onFokus={() => {}} />
          </div>
        </div>
      </div>
      <figcaption className="mt-2 flex items-center gap-2">
        <span aria-hidden="true" className="h-5 w-8 rounded-md border-4 border-neues-rand bg-neues" />neu, noch nicht im Stammbaum
      </figcaption>
    </figure>
  );
}
