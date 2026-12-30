import { ArrowRight, Check } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { wartetEinzeln, type Anfrage, type OffeneAntwort } from "@/drive/ergaenzungen";
import { zeichne, type Bild } from "@/lib/fremdbilder";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { kurzName, lebensjahre, vollerName } from "@/model/abfragen";
import { neueId, type Urheber } from "@/model/bearbeiten";
import { jetzigerWert, uebernimm, vorschlaege, type Personenantwort, type Vorschlag } from "@/model/ergaenzung";
import { wasUebernommen } from "@/model/beitrag";
import type { NochJemand } from "@/model/nochjemand";
import { beschreibe } from "@/model/vorschlagstext";
import { fuegeFotosHinzu } from "@/model/fotos";
import type { Person, Stammbaum } from "@/model/typen";
import { useStand } from "@/stand/kontext";

/** Antwort eines Verwandten: jede Angabe einzeln übernehmen oder weglassen. */
export function AntwortPruefen() {
  const { geheim = "" } = useParams();
  // Von der einen Antwort geht es gleich zur nächsten; die beginnt frisch.
  return <Antwort key={geheim} geheim={geheim} />;
}

function Antwort({ geheim }: { geheim: string }) {
  const { drive } = useStand();
  const [offen, setzeOffen] = useState<{ antwort: OffeneAntwort; bilder: Bild[] }>();
  const [fehler, setzeFehler] = useState(false);
  const verbunden = drive?.stand === "gespeichert" || drive?.stand === "speichert";
  const zugang = drive?.ergaenzungen;

  useEffect(() => {
    if (!verbunden || !zugang || offen || fehler) return;
    let vorbei = false;
    void (async () => {
      try {
        const antwort = await zugang.oeffne(geheim);
        const bilder = await zeichne(antwort.fotos);
        if (!vorbei) setzeOffen({ antwort, bilder });
      } catch {
        if (!vorbei) setzeFehler(true);
      }
    })();
    return () => void (vorbei = true);
  }, [verbunden, zugang, geheim, offen, fehler]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Antwort prüfen</h1>
      {offen ? (
        <Pruefung {...offen} />
      ) : (
        <p role="status" className="mt-4 text-lg">
          {fehler ? "Diese Antwort lässt sich nicht öffnen. " : verbunden ? "Wird geladen …" : "Bitte verbinde dich zuerst mit Google. "}
          {(fehler || !verbunden) && <Link to="/ergaenzungen" className="font-medium text-primary underline underline-offset-4">Zu den Ergänzungen</Link>}
        </p>
      )}
    </div>
  );
}

function Pruefung({ antwort: { anfrage, antwort }, bilder }: { antwort: OffeneAntwort; bilder: Bild[] }) {
  const { baum, fotos, aendere, urheber, drive } = useStand();
  const navigiere = useNavigate();
  // Vorschläge gegen den Stand beim Öffnen; sonst verschwänden sie während des Übernehmens.
  const [anfang] = useState(baum);
  const teile = useMemo(
    () =>
      anfrage.personIds.flatMap((id, i) => {
        const [person, inhalt] = [anfang.personen[id], antwort.personen[i]];
        return person && inhalt ? [{ person, inhalt, liste: vorschlaege(anfang, person, inhalt) }] : [];
      }),
    [anfang, anfrage, antwort],
  );
  const [ziele, setzeZiele] = useState<Record<string, string>>({});
  const zielVon = (personId: string, v: Vorschlag) => (v.art === "feld" ? undefined : (ziele[`${personId} ${((v.art === "name" || v.art === "scheidung") && v.zu) || v.id}`] ?? v.ziele[0]?.wert));
  // Ein Gast sieht den Stammbaum und hat die Lücke angetippt. Gibt es niemand Ähnlichen, genügt ein Klick zum Übernehmen.
  const fuelltLuecke = (v: Vorschlag & { art: "nochJemand" }) => !!anfrage.vorschlag && !v.aehnliche.length && !v.wer.vertraulich && !!v.ziele[0]?.wert.startsWith("neu");
  // Vorgewählt ist nur, was eine Lücke füllt. Ein neues Kind neben vorhandenen könnte doppelt sein.
  const [vorgewaehlt] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        teile.flatMap(({ person, inhalt, liste }) => [
          ...liste
            .filter((v) => v.art === "nochJemand" ? fuelltLuecke(v) : !(v.art !== "feld" && !v.ziele.length) && !jetzigerWert(anfang, person, { vorschlag: v, ziel: v.art === "feld" ? undefined : v.ziele[0]!.wert }) && !(v.art !== "feld" && v.ziele.length > 1 && v.ziele[0]!.wert.startsWith("neu")) && !(v.art === "name" && !v.zu && v.ziele.length > 1) && !(v.art === "scheidung" && v.unklar))
            .map((v) => `${person.id} ${v.id}`),
          // Beim zweiten Durchsehen lägen dieselben Fotos sonst doppelt da.
          ...(anfrage.erledigt ? [] : inhalt.fotos.map((f) => `${person.id} ${f}`)),
        ]),
      ),
  );
  const [an, setzeAn] = useState(vorgewaehlt);
  // Wer Vertrauliches dazuschreibt, meint meist auch, dass es nicht jeder sehen soll.
  const [sichtbar, setzeSichtbar] = useState<Record<string, boolean>>({});
  const siehtMan = (schluessel: string, v: Vorschlag) => sichtbar[schluessel] ?? !(v.art === "nochJemand" && v.wer.vertraulich);
  const [nennen, setzeNennen] = useState(true);
  const [fehler, setzeFehler] = useState("");
  const [wartet, setzeWartet] = useState(false);
  const [danach, setzeDanach] = useState<{ uebernommen: boolean; warten: Anfrage[] }>();
  const weiterKnopf = useRef<HTMLAnchorElement>(null);
  // Der Knopf „Übernehmen“ ist weg; mit der Tastatur geht es sonst von vorne los. `autoFocus` gilt bei Links nicht.
  useEffect(() => weiterKnopf.current?.focus(), [danach]);
  const umgestellt = an.size !== vorgewaehlt.size || [...an].some((a) => !vorgewaehlt.has(a)) || Object.keys(ziele).length > 0 || Object.keys(sichtbar).length > 0;
  /** Bei einem zweiten Versuch dieselben Kennungen, sonst lägen die Bilder doppelt im Speicher. */
  const medienIds = useRef(new Map<string, string>());
  const medienId = (schluessel: string) => {
    const id = medienIds.current.get(schluessel) ?? neueId("m");
    medienIds.current.set(schluessel, id);
    return id;
  };
  const schalte = (schluessel: string) => {
    const neu = new Set(an);
    if (!neu.delete(schluessel)) neu.add(schluessel);
    setzeAn(neu);
  };
  // Wen es noch nicht gibt, der bekommt auch keinen Namen: nur zusammen mit der Hochzeit.
  const brauchtHochzeit = (personId: string, v: Vorschlag) =>
    ((v.art === "name" && v.wessen === "partner") || v.art === "scheidung") && !!v.zu && zielVon(personId, v) === "neu" && !an.has(`${personId} ${v.zu}`);
  const gewaehlteVon = (personId: string, liste: Vorschlag[]) => liste.filter((v) => an.has(`${personId} ${v.id}`) && !brauchtHochzeit(personId, v));
  const bilderVon = (inhalt: Personenantwort) => bilder.filter((b) => inhalt.fotos.includes(b.id));
  const anzahl = teile.reduce(
    (n, { person, inhalt, liste }) => n + gewaehlteVon(person.id, liste).length + bilderVon(inhalt).filter((b) => an.has(`${person.id} ${b.id}`)).length,
    0,
  );
  const erste = anfang.personen[anfrage.personIds[0]!];

  /** Ohne weiterzuführen; sagt, ob es geklappt hat. */
  const schliesseAb = async (uebernehmen: boolean): Promise<boolean> => {
    const trageAlleEin = (stand: Stammbaum, wer: Urheber) =>
      teile.reduce((s, { person, liste }) => {
        return uebernimm(s, person.id, gewaehlteVon(person.id, liste).map((v) => ({ vorschlag: v, ziel: zielVon(person.id, v), verborgen: !siehtMan(`${person.id} ${v.id}`, v) })), wer);
      }, stand);
    if (uebernehmen) {
      try {
        // Zuerst nur probieren: Manches passt einzeln, aber nicht zusammen, etwa zwei neue Mütter.
        trageAlleEin(baum, urheber());
      } catch {
        setzeFehler("Das passt nicht zusammen: Jemand hätte mehr als zwei Eltern oder käme zweimal vor. Bitte nimm einen Haken weg.");
        return false;
      }
    }
    setzeWartet(true);
    setzeFehler("");
    try {
      const neue = !uebernehmen ? [] : teile.flatMap(({ person, inhalt }) =>
        bilderVon(inhalt)
          .filter((b) => an.has(`${person.id} ${b.id}`))
          .map((b, i) => ({ id: medienId(`${person.id} ${b.id}`), blob: b.blob, personId: person.id, dateiname: `${kurzName(person)} ${i + 1}.jpg` })),
      );
      if (neue.length) await fotos.lege(neue.map((n) => ({ id: n.id, klein: n.blob, offen: true, original: { daten: n.blob, name: n.dateiname } })));
      const von = antwort.von;
      const was = teile.flatMap(({ person, inhalt, liste }) =>
        wasUebernommen(
          gewaehlteVon(person.id, liste).map((v) => ({ vorschlag: v, verborgen: !siehtMan(`${person.id} ${v.id}`, v) })),
          bilderVon(inhalt).filter((b) => an.has(`${person.id} ${b.id}`)).length,
        ),
      );
      const neu = uebernehmen && nennen && anfrage.vorschlag && von && erste && was.length > 0;
      await drive!.ergaenzungen.erledige(anfrage.geheim, neu ? { zeit: new Date().toISOString(), von, personId: erste.id, was } : undefined);
      // Erst jetzt: Bräche es vorher ab, trüge ein zweiter Versuch Kinder und Fotos doppelt ein.
      if (uebernehmen) {
        const wer = erste ? kurzName(erste) : "Verwandten";
        aendere(anfrage.vorschlag ? `Vorschlag von ${antwort.von ?? "einem Gast"} zu ${wer} übernommen` : `Angaben von ${wer} übernommen`, (stand, wer) =>
          fuegeFotosHinzu(trageAlleEin(stand, wer), neue, wer),
        );
      }
      return true;
    } catch {
      setzeFehler("Google Drive ist gerade nicht erreichbar. Es hat sich nichts geändert, bitte versuche es noch einmal.");
      setzeWartet(false);
      return false;
    }
  };
  const { frage, erlaube } = useVerlassensfrage(
    umgestellt, "Was du ausgewählt hast, ist noch nicht übernommen. Die Antwort selbst bleibt unter „Ergänzungen“.",
    anzahl && !wartet ? { wort: "Übernehmen", tu: () => schliesseAb(true) } : undefined,
  );
  const fertig = async (uebernehmen: boolean) => {
    if (!(await schliesseAb(uebernehmen))) return;
    erlaube();
    const warten = (await drive!.ergaenzungen.lade().catch(() => undefined))?.anfragen.filter((a) => wartetEinzeln(a) && a.geheim !== anfrage.geheim).reverse() ?? [];
    if (warten.length) return setzeDanach({ uebernommen: uebernehmen, warten });
    void navigiere(uebernehmen && erste ? `/person/${erste.id}` : "/ergaenzungen");
  };

  if (danach) {
    const [naechste] = danach.warten;
    const wer = baum.personen[naechste!.personIds[0]!];
    return (
      <section role="status" className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
        <p className="text-lg font-medium">{danach.uebernommen ? "Übernommen." : "Erledigt, es wurde nichts übernommen."}</p>
        <p className="mt-1">{danach.warten.length === 1 ? "Eine Antwort wartet noch" : `${danach.warten.length} Antworten warten noch`}{wer && `, als Nächstes zu ${kurzName(wer)}`}.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link to={`/ergaenzungen/${naechste!.geheim}`} ref={weiterKnopf}>Nächste Antwort<ArrowRight aria-hidden="true" /></Link></Button>
          {danach.uebernommen && erste && <Button asChild size="lg" variant="outline"><Link to={`/person/${erste.id}`}>Zu {kurzName(erste)}</Link></Button>}
          <Button asChild size="lg" variant="ghost"><Link to="/ergaenzungen">Zu den Ergänzungen</Link></Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <p className="mt-2 text-lg">
        {erste ? <>Zu <Link to={`/person/${erste.id}`} className="font-medium text-primary underline underline-offset-4">{vollerName(erste)}</Link>. </> : "Diese Person ist inzwischen gelöscht. "}
        Übernommen wird nur, was angehakt ist.
      </p>
      {anfrage.vorschlag && (
        <p className="mt-2 wrap-break-word">
          Vorgeschlagen über den Familien-Link von <strong>{antwort.von ?? "einem Gast"}</strong>. Den Namen hat der Gast selbst eingetragen.
          {antwort.quelle && <span className="block">Woher: {antwort.quelle}</span>}
        </p>
      )}
      {anfrage.erledigt && <p className="mt-2 font-medium">Diese Antwort hast du schon bearbeitet.</p>}
      {teile.map(({ person, inhalt, liste }) => (
        <section key={person.id} aria-label={kurzName(person)} className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 className="mb-2 text-2xl font-semibold">{kurzName(person)}</h2>
          {!liste.length && !bilderVon(inhalt).length && <p className="text-muted-foreground">{antwort.hinweis ? "Nur eine Nachricht, siehe unten." : "Nichts Neues."}</p>}
          <ul className="divide-y">
            {liste.map((v) => {
              const schluessel = `${person.id} ${v.id}`;
              return (
                <Zeile
                  key={v.id}
                  vorschlag={v}
                  person={person}
                  an={an.has(schluessel) && !brauchtHochzeit(person.id, v)}
                  brauchtHochzeit={brauchtHochzeit(person.id, v)}
                  ziel={zielVon(person.id, v)}
                  onAn={() => schalte(schluessel)}
                  // Wer eine Stelle wählt, will es dort auch eintragen.
                  onZiel={(z) => { setzeZiele({ ...ziele, [schluessel]: z }); setzeAn(new Set([...an, schluessel])); }}
                  sichtbar={siehtMan(schluessel, v)}
                  onSichtbar={(s) => setzeSichtbar({ ...sichtbar, [schluessel]: s })}
                />
              );
            })}
          </ul>
          {bilderVon(inhalt).length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-4">
              {bilderVon(inhalt).map((b, i) => (
                <li key={b.id}>
                  <label className="grid cursor-pointer gap-2">
                    <img src={b.adresse} alt="" className="h-40 max-w-64 rounded-lg border object-cover" />
                    <span className="flex min-h-11 items-center gap-2">
                      <input type="checkbox" className="size-5 accent-primary" checked={an.has(`${person.id} ${b.id}`)} onChange={() => schalte(`${person.id} ${b.id}`)} />
                      Foto {i + 1} übernehmen
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {antwort.hinweis && (
        <section className="mt-6 rounded-xl border bg-card p-5 shadow-sm kompakt:p-4">
          <h2 className="mb-2 text-2xl font-semibold">Nachricht dazu</h2>
          <p className="whitespace-pre-line wrap-break-word">{antwort.hinweis}</p>
          {anfrage.vorschlag && erste && <Button asChild variant="outline" className="mt-3"><Link to={`/person/${erste.id}/bearbeiten`}>Selbst eintragen</Link></Button>}
        </section>
      )}
      {anfrage.vorschlag && antwort.von && (
        <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 leading-snug">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={nennen} onChange={(e) => setzeNennen(e.target.checked)} />
          <span className="min-w-0 wrap-break-word">„{antwort.von}“ bei den Gästen unter „Neu in der Familie“ nennen</span>
        </label>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" disabled={wartet || !anzahl} onClick={() => void fertig(true)}><Check aria-hidden="true" />{anzahl === 1 ? "1 Angabe übernehmen" : `${anzahl} Angaben übernehmen`}</Button>
        <Button size="lg" variant="outline" disabled={wartet} onClick={() => void fertig(false)}>{anfrage.vorschlag && !anzahl ? "Erledigt" : "Nichts übernehmen"}</Button>
      </div>
      <p className="mt-2 text-muted-foreground">Die Antwort kannst du danach noch 30 Tage unter „Ergänzungen“ nachlesen.</p>
      <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>
      {frage}
    </>
  );
}

interface ZeileProps {
  vorschlag: Vorschlag;
  person: Person;
  an: boolean;
  /** Partnerin oder Partner kommt erst mit der Hochzeit dazu. */
  brauchtHochzeit: boolean;
  ziel?: string;
  onAn: () => void;
  onZiel: (ziel: string) => void;
  /** Ob Gäste eine neu eingetragene Person sehen. */
  sichtbar: boolean;
  onSichtbar: (sichtbar: boolean) => void;
}

function Zeile({ vorschlag, person, an, brauchtHochzeit, ziel, onAn, onZiel, sichtbar, onSichtbar }: ZeileProps) {
  const { baum } = useStand();
  const { titel: was, neu } = beschreibe(vorschlag);
  const titel = vorschlag.art === "nochJemand" ? `Fehlt vielleicht: ${was}` : was;
  const alt = jetzigerWert(baum, baum.personen[person.id] ?? person, { vorschlag, ziel });
  const haengtAn = vorschlag.art === "feld" && vorschlag.feld === "geschichte";
  const unmoeglich = vorschlag.art !== "feld" && !vorschlag.ziele.length;
  return (
    <li className="py-3">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={an} disabled={unmoeglich || brauchtHochzeit} onChange={onAn} />
        <span className="min-w-0 leading-snug">
          <span className="block text-muted-foreground">{titel}</span>
          <span className="block font-semibold whitespace-pre-line wrap-break-word">{neu}</span>
          {alt && <span className="block wrap-break-word">{haengtAn ? "Wird an die vorhandene Geschichte angehängt." : `Bisher: ${alt}`}</span>}
        </span>
      </label>
      {vorschlag.art === "nochJemand" && <Dazu wer={vorschlag.wer} aehnliche={vorschlag.aehnliche} />}
      {unmoeglich && <p className="mt-2 ml-8 font-medium">{vorschlag.art === "name" ? "Dazu ist keine Hochzeit eingetragen." : "Es sind schon zwei Eltern eingetragen."} Übernehmen lässt sich das so nicht.</p>}
      {brauchtHochzeit && <p className="mt-1 ml-8 text-muted-foreground">Geht nur zusammen mit der Hochzeit darüber.</p>}
      {vorschlag.art !== "feld" && !((vorschlag.art === "name" || vorschlag.art === "scheidung") && vorschlag.zu) && vorschlag.ziele.length > 1 && (
        <div className="mt-2 ml-8">
          <NativeSelect aria-label={`${titel} ${neu} eintragen bei`} value={ziel} onChange={(e) => onZiel(e.target.value)}>
            {vorschlag.ziele.map((z) => <NativeSelectOption key={z.wert} value={z.wert}>{z.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      )}
      {vorschlag.art === "nochJemand" && ziel?.startsWith("neu") && (
        <label className="mt-2 ml-8 flex min-h-11 cursor-pointer items-center gap-3 leading-snug">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={sichtbar} onChange={(e) => onSichtbar(e.target.checked)} />
          Gäste mit dem Familien-Link sehen diese Person
        </label>
      )}
    </li>
  );
}

/** Was zum Vorschlag dazugehört, und wer es im Stammbaum schon sein könnte. */
function Dazu({ wer: { quelle, vertraulich }, aehnliche }: { wer: NochJemand; aehnliche: Person[] }) {
  return (
    <div className="mt-1 ml-8 grid gap-1 leading-snug wrap-break-word">
      {quelle && <p>Woher: {quelle}</p>}
      {vertraulich && <p className="whitespace-pre-line">Vertraulich: {vertraulich}</p>}
      {(quelle || vertraulich) && <p className="text-muted-foreground">Kommt in die vertrauliche Notiz der Person.</p>}
      {aehnliche.length > 0 && (
        <p className="mt-1 rounded-lg border-2 border-warten-rand bg-warten/50 px-3 py-2">
          Vielleicht schon im Stammbaum:{" "}
          {aehnliche.map((p, i) => (
            <Fragment key={p.id}>
              {i > 0 && ", "}
              <a href={`#/person/${p.id}`} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-4">{[kurzName(p), lebensjahre(p)].filter(Boolean).join(", ")}</a>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
