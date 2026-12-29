import { Printer } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { NichtGefunden } from "@/components/NichtGefunden";
import { Personenwahl } from "@/components/Personenwahl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  alterText, elternVon, EREIGNIS_NAMEN, familienVon, geschwisterVon, alleKinderVon, kurzName, lebensjahre, nachZeit, partnerIn, vollerName, weitereElternVon,
} from "@/model/abfragen";
import { besonderesElternwort, besonderesKindwort, geschwisterwort, titelWeitereEltern } from "@/model/elternart";
import { buchkapitel, type Buchumfang } from "@/model/buch";
import { heute, zeigeDatum } from "@/model/datum";
import { hauptfoto } from "@/model/fotos";
import { beinamen, nameMitGeburtsname, namensfolge } from "@/model/namen";
import { titelVon } from "@/model/titel";
import type { Ereignis, Medium, Person, Stammbaum } from "@/model/typen";
import { startpersonId } from "@/model/uebersicht";
import { ohneVerborgene } from "@/model/verborgen";
import { useFoto, useStand } from "@/stand/kontext";

const UMFANG: Record<Buchumfang, string> = { person: "Nur diese Person", vorfahren: "Mit Vorfahren", nachkommen: "Mit Nachkommen" };

/** Buch zum Drucken; was am Bildschirm steht, kommt aufs Papier. Auswahl in der Adresse, damit „Zurück“ stimmt. */
export function Familienbuch() {
  const { baum: ganzer, zuletzt } = useStand();
  const baum = useMemo(() => ohneVerborgene(ganzer), [ganzer]);
  const { id = zuletzt.find((z) => z in baum.personen) ?? startpersonId(baum) ?? "" } = useParams();
  const [suche] = useSearchParams();
  const navigiere = useNavigate();
  const person = baum.personen[id];
  const gewaehlt = suche.get("umfang") ?? "";
  const umfang = gewaehlt in UMFANG ? (gewaehlt as Buchumfang) : "vorfahren";
  const alle = useMemo(() => (person ? buchkapitel(baum, person, umfang) : []), [baum, person, umfang]);
  if (!person && ganzer.personen[id]) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
        <h1 className="text-3xl font-semibold sm:text-4xl">Familienbuch</h1>
        <p className="mt-2 mb-6 text-lg">{kurzName(ganzer.personen[id])} ist für Gäste ausgeblendet und kommt daher in kein Buch. Das lässt sich unter „Bearbeiten“ ändern.</p>
        <Personenwahl ohne={[id]} onWahl={(p) => void navigiere(`/buch/${p.id}`)} />
      </div>
    );
  }
  if (!person) return <NichtGefunden />;

  const hoechstens = alle.length - 1;
  const generationen = Math.min(Number(suche.get("generationen")) || 3, hoechstens);
  const kapitel = alle.slice(0, generationen + 1);
  const nummern = new Map(kapitel.flatMap((k) => k.personen).map((p, i) => [p.id, i + 1]));
  const gehe = (wer: string, was: Buchumfang, wieViele: number) =>
    void navigiere(`/buch/${wer}?umfang=${was}&generationen=${wieViele || 3}`, { replace: true });
  const titel = umfang === "person" ? vollerName(person) : `Die ${umfang === "vorfahren" ? "Vorfahren" : "Nachkommen"} von ${kurzName(person)}`;

  return (
    <div className="buch mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5 print:max-w-none print:p-0">
      <div className="print:hidden">
        <h1 className="text-3xl font-semibold sm:text-4xl">Familienbuch</h1>
        <p className="mt-2 text-lg">Zum Ausdrucken oder als PDF. Unten siehst du, was im Buch steht.</p>
        <div className="mt-6 flex flex-wrap items-end gap-4">
          <div>
            <p className="mb-2 font-semibold">{kurzName(person)}</p>
            <Personenwahl ohne={[id]} onWahl={(p) => gehe(p.id, umfang, generationen)} />
          </div>
          <Feld id="umfang" name="Umfang">
            <NativeSelect id="umfang" value={umfang} onChange={(e) => gehe(id, e.target.value as Buchumfang, generationen)}>
              {Object.entries(UMFANG).map(([wert, text]) => <NativeSelectOption key={wert} value={wert}>{text}</NativeSelectOption>)}
            </NativeSelect>
          </Feld>
          {umfang !== "person" && hoechstens > 0 && (
            <Feld id="generationen" name="Generationen">
              <NativeSelect id="generationen" value={generationen} onChange={(e) => gehe(id, umfang, Number(e.target.value))}>
                {Array.from({ length: hoechstens }, (_, i) => <NativeSelectOption key={i} value={i + 1}>{i + 1}</NativeSelectOption>)}
              </NativeSelect>
            </Feld>
          )}
          <Button onClick={() => window.print()}><Printer aria-hidden="true" />Drucken</Button>
        </div>
        <p className="mt-4 text-muted-foreground">
          {nummern.size === 1 ? "1 Person" : `${nummern.size} Personen`} · Für ein PDF im Druckfenster „Als PDF speichern“ wählen.
        </p>
        {baum !== ganzer && <p className="mt-2 font-medium">Personen, die du für Gäste ausgeblendet hast, fehlen hier. Lebensgeschichten stehen unverändert im Buch und könnten sie trotzdem nennen.</p>}
      </div>

      {umfang !== "person" && <Deckblatt baum={baum} person={person} titel={titel} />}
      {kapitel.map((k, i) => (
        <section key={i} aria-label={k.titel || kurzName(person)} className="mt-10 print:mt-0">
          {k.titel && <h2 className="mb-6 border-b-2 border-primary pb-2 text-3xl font-semibold break-after-avoid print:pt-6">{k.titel}</h2>}
          {k.personen.map((p) => <Eintrag key={p.id} baum={baum} person={p} nummern={nummern} />)}
        </section>
      ))}
    </div>
  );
}

function Feld({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id} className="text-base">{name}</Label>{children}</div>;
}

function Deckblatt({ baum, person, titel }: { baum: Stammbaum; person: Person; titel: string }) {
  const foto = useFoto(hauptfoto(person));
  return (
    <section aria-label="Deckblatt" className="buch-deckblatt mt-10 flex min-h-96 flex-col items-center justify-center gap-6 rounded-xl border bg-card p-8 text-center shadow-sm print:rounded-none print:border-4 print:border-double print:border-primary print:shadow-none">
      <p className="font-serif text-xl text-muted-foreground">{titelVon(baum)}</p>
      {foto && <img src={foto} alt="" className="max-h-80 max-w-full rounded-lg" />}
      <h2 className="text-4xl leading-tight font-semibold sm:text-5xl">{titel}</h2>
      <p className="font-serif text-xl">{lebensjahre(person)}</p>
      <p className="text-muted-foreground">Stand {zeigeDatum(heute())}</p>
    </section>
  );
}

function Eintrag({ baum, person, nummern }: { baum: Stammbaum; person: Person; nummern: Map<string, number> }) {
  const nummer = nummern.size > 1 ? nummern.get(person.id) : undefined;
  const andere = beinamen(person).join(" · ");
  const folge = namensfolge(person);
  const medien = person.medienIds.flatMap((m) => baum.medien[m] ?? []);
  // Das heutige Alter Lebender wäre im gedruckten Buch bald falsch.
  const alter = person.ereignisse.some((e) => e.art === "tod") ? alterText(person) : undefined;
  return (
    <article className="mb-10 leading-relaxed">
      <header className="mb-3 break-after-avoid break-inside-avoid">
        <h3 className="text-2xl font-semibold wrap-break-word">
          {nummer && <span className="mr-2 text-primary">{nummer}</span>}
          {nameMitGeburtsname(person)}
        </h3>
        {andere && <p className="font-serif text-lg text-muted-foreground italic">{andere}</p>}
        <p className="text-muted-foreground">{[lebensjahre(person), alter].filter(Boolean).join(" · ")}</p>
      </header>
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)] print:grid-cols-[9rem_minmax(0,1fr)]">
        {nachZeit(person.ereignisse).filter((e) => e.art === "tod" || angaben(e)).map((e) => <Zeile key={e.id} name={EREIGNIS_NAMEN[e.art]}>{angaben(e)}</Zeile>)}
        {folge.length > 0 && <Zeile name="Namen">{folge.map((n) => (n.dazu ? `${n.name} (${n.dazu})` : n.name)).join(", ")}</Zeile>}
        {person.beruf && <Zeile name="Beruf">{person.beruf}{(person.berufVon || person.berufBis) && ` (${person.berufVon ?? "?"} – ${person.berufBis ?? "?"})`}</Zeile>}
        {person.hobby && <Zeile name="Hobby">{person.hobby}</Zeile>}
        {person.ausbildung && <Zeile name="Ausbildung">{person.ausbildung}</Zeile>}
        {person.religion && <Zeile name="Religion">{person.religion}</Zeile>}
        <Familie baum={baum} person={person} nummern={nummern} />
      </dl>
      {medien.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-4">{medien.map((m) => <Bild key={m.id} medium={m} />)}</div>
      )}
      {person.notiz && (
        <div className="mt-4 font-serif text-lg leading-relaxed print:text-base">
          {person.notiz.split(/\n\s*\n/).map((absatz, i) => <p key={i} className="mb-3 whitespace-pre-line wrap-break-word">{absatz}</p>)}
        </div>
      )}
    </article>
  );
}

function Familie({ baum, person, nummern }: { baum: Stammbaum; person: Person; nummern: Map<string, number> }) {
  const namen = (liste: Person[], wort: (p: Person) => string | undefined = () => undefined) =>
    liste.map((p, i) => {
      const nr = nummern.get(p.id);
      return <span key={p.id}>{i > 0 && ", "}{kurzName(p)}{` (${[wort(p), nr && nummern.size > 1 ? nr : lebensjahre(p)].filter(Boolean).join(", ")})`}</span>;
    });
  const eltern = elternVon(baum, person);
  const weitere = weitereElternVon(baum, person);
  const alsEltern = (e: Person) => besonderesElternwort(person, e);
  const geschwister = geschwisterVon(baum, person);
  return (
    <>
      {eltern.length > 0 && <Zeile name="Eltern">{namen(eltern, alsEltern)}</Zeile>}
      {weitere.length > 0 && <Zeile name={titelWeitereEltern(baum, person)}>{namen(weitere, alsEltern)}</Zeile>}
      {geschwister.length > 0 && <Zeile name="Geschwister">{namen(geschwister.map((g) => g.person), (p) => geschwister.filter((g) => g.person === p && g.art).map(geschwisterwort)[0])}</Zeile>}
      {familienVon(baum, person).map((f) => {
        const partner = partnerIn(baum, f, person);
        const kinder = alleKinderVon(baum, f);
        return [
          partner && <Zeile key={`${f.id}-partner`} name={f.ereignisse.some((e) => e.art === "scheidung") ? "Geschieden von" : "Partner"}>{namen([partner])}</Zeile>,
          ...f.ereignisse.map((e) => angaben(e) && <Zeile key={e.id} name={EREIGNIS_NAMEN[e.art]}>{angaben(e)}</Zeile>),
          kinder.length > 0 && <Zeile key={`${f.id}-kinder`} name={kinder.length === 1 ? "Kind" : "Kinder"}>{namen(kinder, (k) => besonderesKindwort(k, person))}</Zeile>,
        ];
      })}
    </>
  );
}

function Zeile({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-semibold break-inside-avoid max-sm:not-first:mt-2 print:mt-0">{name}</dt>
      <dd className="min-w-0 break-inside-avoid wrap-break-word whitespace-pre-line">{children || "ohne nähere Angaben"}</dd>
    </>
  );
}

// Adresse und Telefon gehören nicht in ein Buch, das man weitergibt.
const angaben = (e: Ereignis) =>
  [e.datum && zeigeDatum(e.datum), e.ort, e.paten && `Paten: ${e.paten}`, e.ursache, e.notiz].filter(Boolean).join(" · ");

function Bild({ medium }: { medium: Medium }) {
  const adresse = useFoto(medium.id);
  if (!adresse) return null;
  const text = [medium.titel, medium.datum && zeigeDatum(medium.datum)].filter(Boolean).join(" · ");
  return (
    <figure className="max-w-full break-inside-avoid">
      <img src={adresse} alt={text} className="max-h-72 max-w-full rounded-lg" />
      {text && <figcaption className="mt-1 max-w-72 text-muted-foreground">{text}</figcaption>}
    </figure>
  );
}
