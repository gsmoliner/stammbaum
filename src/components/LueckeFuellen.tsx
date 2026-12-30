import { useId, useRef, useState, type FormEvent } from "react";
import { AndererElternteil, AndererElternteilKlappe, MitWemWahl } from "@/components/AndererElternteil";
import { AuchElternteil, type JaNein } from "@/components/AuchElternteil";
import { DatumFeld } from "@/components/DatumFeld";
import { Fotowahl, type Bilder } from "@/components/Fotowahl";
import { HeiratFragen } from "@/components/HeiratAngaben";
import { Textfeld } from "@/components/Textfeld";
import { VerstorbenFelder } from "@/components/VerstorbenFelder";
import { Wahlreihe } from "@/components/Wahlreihe";
import { FensterKnoepfe } from "@/components/FensterKnoepfe";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Schlitz } from "@/lib/paket";
import { neuesGeheimnis } from "@/lib/umschlag";
import { schickeVorschlag, useAbsender, vorschlagsfehler } from "@/lib/vorschlag";
import { familienVon, kurzName } from "@/model/abfragen";
import { anfangswert, JEMAND_ANDERER } from "@/model/andererelternteil";
import { bisher, leereAntwort, type Personenantwort } from "@/model/ergaenzung";
import { heiratZumSchicken, zweiterPartner, type Heiratsantwort } from "@/model/heirat";
import { LEERE_PERSON, ROLLEN, type Rolle } from "@/model/nochjemand";
import type { Stammbaum } from "@/model/typen";
import { alleinMitKindern } from "@/model/zusammengehoerig";
import { useStand, type Luecke } from "@/stand/kontext";

const TITEL: Record<Luecke["art"], string> = {
  vater: "Vater eintragen", mutter: "Mutter eintragen", partner: "Partner/in eintragen", kind: "Kind eintragen", geschwister: "Geschwister eintragen",
  geburt: "Geburt eintragen", tod: "Todestag eintragen",
};

const ELTERNROLLEN = [["vater", ROLLEN.vater.name], ["mutter", ROLLEN.mutter.name]] as const;

function rollen({ art, person }: Luecke): Rolle[] {
  if (art === "vater" || art === "mutter") return [art];
  if (art === "partner") return person.geschlecht === "w" ? ["partner", "partnerin"] : ["partnerin", "partner"];
  if (art === "kind") return ["tochter", "sohn"];
  return art === "geschwister" ? ["schwester", "bruder"] : [];
}

interface Props {
  luecke: Luecke;
  /** Der Stammbaum, wie ihn der Eigentümer kennt. */
  baum: Stammbaum;
  schlitz: Schlitz;
  onZu: () => void;
  onFertig: () => void;
}

/** Fenster für Gäste: genau das eintragen, was an dieser Stelle fehlt. Geht als Vorschlag an den Eigentümer. */
export function LueckeFuellen({ luecke, baum, schlitz, onZu, onFertig }: Props) {
  const { art, person } = luecke;
  const id = useId();
  const auswahl = rollen(luecke);
  const [rolle, setzeRolle] = useState<Rolle | "">(auswahl.length === 1 ? auswahl[0]! : "");
  const [vorname, setzeVorname] = useState("");
  const [nachname, setzeNachname] = useState(art === "vater" || art === "kind" || art === "geschwister" ? person.nachname : "");
  const [datum, setzeDatum] = useState("");
  const [tod, setzeTod] = useState({ verstorben: false, tod: "" });
  const [ort, setzeOrt] = useState("");
  const [quelle, setzeQuelle] = useState("");
  const stand = useStand();
  const mitbau = stand.gast?.mitbau;
  const [von, setzeVon] = useAbsender(baum, mitbau?.name);
  const [fotos, setzeFotos] = useState<string[]>([]);
  // Nur beim Mitbauen: Sonst kennt der Eigentümer die neue Person noch nicht, an der die Hochzeit hängt.
  const gegenueber = mitbau ? zweiterPartner(baum, baum.personen[person.id] ?? person, art) : undefined;
  const [heirat, setzeHeirat] = useState<Heiratsantwort>({});
  const [bilder, setzeBilder] = useState<Bilder>({});
  // Selbst vorgeschlagene Partnerschaften kennt der Eigentümer noch nicht.
  const familien = art === "kind" ? familienVon(baum, baum.personen[person.id] ?? person) : [];
  // Eine unbekannte Familie ist eine selbst vorgeschlagene: Dann ist es für den Eigentümer jemand anderer.
  const [mit, setzeMit] = useState(() => anfangswert(familien, luecke.familieId === undefined || baum.familien[luecke.familieId] ? luecke.familieId : ""));
  /** Noch kein Partner da: Der andere Elternteil steht hinter einer Zeile zum Aufklappen. */
  const kannAnderen = !!mitbau && art === "kind" && !familien.length;
  const jemand = (familien.length > 0 || kannAnderen) && mit.wahl === JEMAND_ANDERER;
  // Auch die selbst vorgeschlagenen Kinder zählen. Ein Brief trägt nur an einer Stelle ein, daher höchstens eine Frage.
  const allein = mitbau && art === "partner" ? alleinMitKindern(stand.baum, stand.baum.personen[person.id] ?? person).slice(0, 1) : [];
  const [auch, setzeAuch] = useState<Record<string, JaNein>>({});
  /** Den Namen kann nur schicken, wer an der eben vorgeschlagenen Person weiterbauen darf. */
  const mitName = !!mitbau && jemand;
  // Fehlt das Geschlecht, sagt die App nicht von selbst, ob Vater oder Mutter fehlt.
  const [gewaehlteRolle, setzeGewaehlteRolle] = useState<"vater" | "mutter">();
  const elternrolle = !mitName ? undefined : person.geschlecht === "m" ? "mutter" : person.geschlecht === "w" ? "vater" : gewaehlteRolle;
  const [sendet, setzeSendet] = useState(false);
  const [fehler, setzeFehler] = useState("");
  const brief = useRef("");
  const dazubrief = useRef("");
  const ehebrief = useRef("");
  const nurDatum = !auswahl.length;

  const sende = async (e: FormEvent) => {
    e.preventDefault();
    if (nurDatum ? !datum.trim() && !ort.trim() : !vorname.trim() && !nachname.trim()) {
      return setzeFehler(nurDatum ? "Bitte trag ein Datum oder einen Ort ein." : "Bitte trag zumindest einen Vornamen oder Nachnamen ein.");
    }
    if (!nurDatum && !rolle) return setzeFehler("Bitte wähle noch, wer das ist.");
    if (familien.length && !mit.wahl) return setzeFehler("Bitte wähle noch, wer der andere Elternteil ist.");
    if (mitName && !elternrolle && (mit.vorname.trim() || mit.nachname.trim())) return setzeFehler("Bitte wähle noch, ob der andere Elternteil Vater oder Mutter ist.");
    if (!von.trim()) return setzeFehler("Bitte schreib noch deinen Namen dazu.");
    setzeSendet(true);
    setzeFehler("");
    const angaben: Personenantwort = leereAntwort();
    if (nurDatum) {
      const [d, o] = art === "tod" ? (["sterbedatum", "sterbeort"] as const) : (["geburtsdatum", "geburtsort"] as const);
      angaben.felder = { ...(datum.trim() && { [d]: datum.trim() }), ...(ort.trim() && { [o]: ort.trim() }) };
    } else {
      angaben.nochJemand = [{ ...LEERE_PERSON, rolle: rolle as Rolle, vorname: vorname.trim(), nachname: nachname.trim(), geburt: datum.trim(), tod: tod.tod.trim(), ...(tod.verstorben && { verstorben: true as const }), ...(jemand ? { andere: true } : mit.wahl && { familieId: mit.wahl }) }];
    }
    // Als Elternteil des Kindes eingetragen, steht die Person auch gleich beim Partner.
    const kind = allein.find((a) => auch[a.familie.id] === "ja")?.kinder[0];
    if (kind) angaben.nochJemand = angaben.nochJemand?.map((n) => ({ ...n, rolle: rolle === "partner" ? "vater" : "mutter" }));
    try {
      brief.current ||= neuesGeheimnis();
      await schickeVorschlag(schlitz, brief.current, { personId: (kind ?? person).id, von: von.trim(), quelle: quelle.trim(), hinweis: "", angaben });
      const heiratDazu = gegenueber && heiratZumSchicken(gegenueber, { nachname: nachname.trim() }, heirat);
      const anderer = { vorname: mit.vorname.trim(), nachname: mit.nachname.trim() };
      const elternteil = elternrolle && (anderer.vorname || anderer.nachname) ? { ...LEERE_PERSON, ...anderer, rolle: elternrolle } : undefined;
      if (fotos.length || heiratDazu || elternteil) {
        // Fotos, Hochzeit und der andere Elternteil gehören zur neuen Person, daher ein zweiter Brief, der an den ersten anschließt.
        dazubrief.current ||= neuesGeheimnis();
        await schickeVorschlag(
          schlitz, dazubrief.current,
          { personId: `p_${brief.current}_noch0`, von: von.trim(), quelle: "", hinweis: "", angaben: { ...leereAntwort(), fotos, ...heiratDazu, ...(elternteil && { nochJemand: [elternteil] }) } },
          new Map(fotos.map((f) => [f, bilder[f]!.blob])),
        );
      }
      const ehe = elternteil && heiratZumSchicken(person, anderer, mit.heirat);
      if (ehe) {
        // Ob die beiden verheiratet waren, hängt am anderen Elternteil und damit am zweiten Brief.
        ehebrief.current ||= neuesGeheimnis();
        await schickeVorschlag(schlitz, ehebrief.current, { personId: `p_${dazubrief.current}_noch0`, von: von.trim(), quelle: "", hinweis: "", angaben: { ...leereAntwort(), ...ehe } });
      }
      onFertig();
    } catch (grund) {
      setzeFehler(vorschlagsfehler(grund));
      setzeSendet(false);
    }
  };

  const andererElternteil = (
    <>
      {person.geschlecht === "u" && <Wahlreihe frage="Der andere Elternteil ist" wahl={ELTERNROLLEN} wert={gewaehlteRolle} onWert={setzeGewaehlteRolle} />}
      <AndererElternteil person={elternrolle ? { ...person, geschlecht: elternrolle === "mutter" ? "m" : "w" } : person} wert={mit} onWert={setzeMit} nurNeu />
    </>
  );

  return (
    <Dialog open onOpenChange={(offen) => !offen && onZu()}>
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>{TITEL[art]}</DialogTitle>
        <DialogDescription>Für {kurzName(person)}. Trag ein, was du weißt, der Rest bleibt leer.</DialogDescription>
        <form onSubmit={(e) => void sende(e)} onChange={() => setzeFehler("")} noValidate data-geaendert={fotos.length || Object.keys(heirat).length ? "" : undefined} className="grid gap-4">
          {auswahl.length > 1 && (
            <fieldset>
              <legend className="mb-1.5 font-medium">Wer ist das?</legend>
              <div className="flex flex-wrap gap-x-6">
                {auswahl.map((r) => (
                  <Label key={r} className="min-h-11 text-base font-normal">
                    <input type="radio" name={`${id}-rolle`} className="size-5 accent-primary" checked={rolle === r} onChange={() => setzeRolle(r)} />
                    {ROLLEN[r].name}
                  </Label>
                ))}
              </div>
            </fieldset>
          )}
          {familien.length > 0 && (
            <div className="grid min-w-0 gap-2">
              <MitWemWahl person={person} baum={baum} familien={familien} wahl={mit.wahl} onWahl={(wahl) => setzeMit({ ...mit, wahl })} />
              {mitName && andererElternteil}
              {jemand && !mitbau && <p role="status" className="leading-snug text-muted-foreground">Weißt du, wer das ist? Dann schreib den Namen unten bei „Woher weißt du das?“ dazu.</p>}
            </div>
          )}
          {kannAnderen && (
            <AndererElternteilKlappe offen={jemand} onAuf={() => setzeMit({ ...mit, wahl: JEMAND_ANDERER })}>{andererElternteil}</AndererElternteilKlappe>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {nurDatum ? (
              <>
                <DatumFeld beschriftung={art === "tod" ? "Sterbedatum" : "Geburtsdatum"} {...(art === "tod" ? { geburt: bisher(person, "geburtsdatum") } : { tod: bisher(person, "sterbedatum") })} wert={datum} onWert={setzeDatum} />
                <Textfeld beschriftung={art === "tod" ? "Sterbeort" : "Geburtsort"} wert={ort} onWert={setzeOrt} />
              </>
            ) : (
              <>
                <Textfeld beschriftung="Vorname" wert={vorname} onWert={setzeVorname} />
                <Textfeld beschriftung={art === "mutter" ? "Nachname bei der Geburt" : "Nachname"} wert={nachname} onWert={setzeNachname} />
                <DatumFeld beschriftung="Geburtsdatum" wert={datum} onWert={setzeDatum} />
                <VerstorbenFelder {...tod} geburt={datum} onWert={setzeTod} className="sm:pt-7" />
              </>
            )}
            <Textfeld beschriftung="Woher weißt du das? (freiwillig)" wert={quelle} onWert={setzeQuelle} />
            {!mitbau && <Textfeld beschriftung="Dein Name" wert={von} onWert={setzeVon} />}
          </div>
          <AuchElternteil allein={allein} partner={{ vorname, nachname, geschlecht: rolle === "partner" ? "m" : rolle === "partnerin" ? "w" : "u" }} wert={auch} onWert={setzeAuch} />
          {gegenueber && <HeiratFragen paar={[gegenueber, { vorname, nachname }]} wert={heirat} onWert={setzeHeirat} />}
          {mitbau && !nurDatum && <Fotowahl name={vorname.trim() || "dieser Person"} fotos={fotos} onFotos={setzeFotos} bilder={bilder} onBilder={setzeBilder} />}
          <div>
            <FensterKnoepfe wort={sendet ? "Wird geschickt …" : "Abschicken"} gesperrt={sendet} onAbbrechen={onZu} />
            <p role="alert" className="mt-2 font-medium text-destructive empty:hidden">{fehler}</p>
            <p className="mt-2 leading-snug text-muted-foreground">{mitbau ? "Du siehst es gleich gestrichelt im Stammbaum und kannst dort weiterbauen." : "Du siehst es gleich gestrichelt im Stammbaum."} Alle anderen sehen es, sobald es geprüft ist. Dein Name steht dann unter „Neu in der Familie“.</p>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
