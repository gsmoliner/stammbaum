import { Check, ImagePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { SuchDialog } from "@/components/PersonenSuche";
import { Button } from "@/components/ui/button";
import { verkleinere } from "@/lib/bild";
import { useVerlassensfrage } from "@/lib/verlassen-frage";
import { cn } from "@/lib/utils";
import { kurzName, lebensjahre } from "@/model/abfragen";
import { neueId } from "@/model/bearbeiten";
import { fuegeFotosHinzu, ordneZu, type Zuordnung } from "@/model/fotos";
import type { Person } from "@/model/typen";
import { useStand } from "@/stand/kontext";

interface Zeile {
  schluessel: string;
  datei: File;
  klein: Blob;
  adresse: string;
  zuordnung: Zuordnung;
  /** Wem das Foto beim Übernehmen zugeordnet wird; leer heißt überspringen. */
  personIds: string[];
}

/** Viele Fotos auf einmal: Vorschlag je Bild, Übernahme erst nach Bestätigung. */
export function FotosEinlesen() {
  const { baum, fotos, aendere } = useStand();
  const navigiere = useNavigate();
  const [zeilen, setzeZeilen] = useState<Zeile[]>([]);
  const [fortschritt, setzeFortschritt] = useState("");
  const [fehler, setzeFehler] = useState("");
  const [ueber, setzeUeber] = useState(false);
  const [sucheFuer, setzeSucheFuer] = useState<string>();
  const adressen = useRef<string[]>([]);
  useEffect(() => () => adressen.current.forEach((a) => URL.revokeObjectURL(a)), []);

  const lies = async (dateien: File[]) => {
    if (!dateien.length) return;
    setzeFehler("");
    await fotos.oeffne().catch(() => {});
    const nicht: string[] = [];
    for (const [i, datei] of dateien.entries()) {
      setzeFortschritt(`Bild ${i + 1} von ${dateien.length} wird vorbereitet …`);
      try {
        const klein = await verkleinere(datei);
        const adresse = URL.createObjectURL(klein);
        adressen.current.push(adresse);
        const zuordnung = ordneZu(baum, datei.name, (m) => fotos.hat(m));
        const personIds = zuordnung.art === "bekannt" ? zuordnung.personIds : [];
        const zeile = { schluessel: neueId("m"), datei, klein, adresse, zuordnung, personIds };
        // Dieselbe Datei nicht zweimal, etwa wenn der Ordner ein zweites Mal gewählt wird.
        setzeZeilen((alt) => (alt.some((z) => z.datei.name === datei.name && z.datei.size === datei.size) ? alt : [...alt, zeile]));
      } catch {
        nicht.push(datei.name);
      }
    }
    setzeFortschritt("");
    if (nicht.length) setzeFehler(`Keine lesbaren Bilder: ${nicht.join(", ")}`);
  };

  const setzePersonen = (schluessel: string, personIds: string[]) =>
    setzeZeilen((alt) => alt.map((z) => (z.schluessel === schluessel ? { ...z, personIds } : z)));
  const gewaehlt = zeilen.filter((z) => z.personIds.length);

  const legeAb = async (): Promise<boolean> => {
    const vergeben = new Set<string>();
    const neue = gewaehlt.map((z) => {
      // Ein bekannter Fotoname bekommt sein Bild; zwei Dateien gleichen Namens bleiben zwei Fotos.
      const bekannt = z.zuordnung.art === "bekannt" && !vergeben.has(z.zuordnung.medienId) ? z.zuordnung.medienId : undefined;
      if (bekannt) vergeben.add(bekannt);
      return { ...z, id: bekannt ?? z.schluessel };
    });
    try {
      await fotos.lege(neue.map((z) => ({ id: z.id, klein: z.klein, offen: true, original: { daten: z.datei, name: z.datei.name } })));
    } catch {
      setzeFehler("Die Fotos ließen sich nicht speichern. Vielleicht ist der Speicher dieses Browsers voll.");
      return false;
    }
    aendere(neue.length === 1 ? "Foto hinzugefügt" : `${neue.length} Fotos hinzugefügt`, (stand, wer) =>
      fuegeFotosHinzu(stand, neue.flatMap((z) => z.personIds.map((personId) => ({ id: z.id, dateiname: z.datei.name, personId }))), wer),
    );
    return true;
  };
  // Solange welche niemandem zugeordnet sind, fielen sie dabei wortlos weg.
  const { frage, erlaube } = useVerlassensfrage(
    zeilen.length > 0 || !!fortschritt, "Die ausgewählten Fotos sind noch nicht übernommen.",
    gewaehlt.length > 0 && gewaehlt.length === zeilen.length && !fortschritt ? { wort: "Übernehmen", tu: legeAb } : undefined,
  );
  const uebernimm = async () => {
    if (!(await legeAb())) return;
    erlaube();
    void navigiere("/");
  };

  // Auf der ganzen Seite: Neben dem Feld losgelassen, öffnete der Browser sonst das Bild statt der App.
  const abgelegt = useRef(lies);
  useEffect(() => void (abgelegt.current = lies));
  useEffect(() => {
    const ende = new AbortController();
    const hoere = (art: "dragenter" | "dragover" | "dragleave" | "drop", tu: (e: DragEvent) => void) =>
      window.addEventListener(art, (e) => { if (e.dataTransfer?.types.includes("Files")) tu(e); }, { signal: ende.signal });
    const zeige = (e: DragEvent) => { e.preventDefault(); setzeUeber(true); };
    hoere("dragenter", zeige);
    hoere("dragover", zeige);
    // Ohne `relatedTarget` hat die Maus das Fenster verlassen, sonst nur ein Element darin.
    hoere("dragleave", (e) => { if (!e.relatedTarget) setzeUeber(false); });
    hoere("drop", (e) => { e.preventDefault(); setzeUeber(false); void abgelegt.current([...e.dataTransfer!.files]); });
    return () => ende.abort();
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-10 flach:py-4 kompakt:py-5">
      <h1 className="text-3xl font-semibold sm:text-4xl">Fotos hinzufügen</h1>
      <p className="mt-3 text-lg">
        Wähle alle Fotos auf einmal aus. Du siehst zuerst, zu wem sie gehören, übernommen wird noch nichts. Wie die Dateien
        heißen, ist egal: Wen die App nicht erkennt, wählst du danach selbst aus.
      </p>
      <label
        className={cn(
          "mt-6 flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-card p-4 text-center hover:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring",
          ueber && "border-primary bg-accent",
        )}
      >
        <ImagePlus aria-hidden="true" className="size-8" />
        <span className="font-medium">Fotos auswählen</span>
        <span className="text-muted-foreground pointer-coarse:hidden">oder aus dem Ordner hierher ziehen</span>
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={(e) => {
            const dateien = [...(e.target.files ?? [])];
            e.target.value = "";
            void lies(dateien);
          }}
        />
      </label>
      <p role="status" className="mt-3 empty:hidden">{fortschritt}</p>
      {fehler && <p role="alert" className="mt-3 font-medium text-destructive">{fehler}</p>}

      {zeilen.length > 0 && (
        <>
          <h2 className="mt-8 text-2xl font-semibold">Bitte prüfen</h2>
          <p className="mt-1 text-muted-foreground">
            {gewaehlt.length} von {zeilen.length} Fotos sind zugeordnet. Der Rest wird übersprungen.
          </p>
          <ul className="mt-3 divide-y rounded-xl border bg-card px-4 shadow-sm">
            {zeilen.map((z) => (
              <Fotozeile
                key={z.schluessel}
                zeile={z}
                personen={z.personIds.flatMap((p) => baum.personen[p] ?? [])}
                vorschlag={z.zuordnung.art === "offen" && z.zuordnung.vorschlag ? baum.personen[z.zuordnung.vorschlag] : undefined}
                onPersonen={(ids) => setzePersonen(z.schluessel, ids)}
                onSuche={() => setzeSucheFuer(z.schluessel)}
              />
            ))}
          </ul>
        </>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        {zeilen.length > 0 && (
          <Button size="lg" disabled={!gewaehlt.length || !!fortschritt} onClick={() => void uebernimm()}>
            {gewaehlt.length === 1 ? "1 Foto übernehmen" : `${gewaehlt.length} Fotos übernehmen`}
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={() => void navigiere("/")}>Abbrechen</Button>
      </div>
      {frage}
      <SuchDialog
        titel="Wer ist auf dem Foto?"
        neu
        hinweis="Weitere Personen kannst du später beim Foto ergänzen."
        offen={!!sucheFuer}
        onOffen={(offen) => !offen && setzeSucheFuer(undefined)}
        onWahl={(p) => sucheFuer && setzePersonen(sucheFuer, [p.id])}
      />
    </div>
  );
}

interface FotozeileProps {
  zeile: Zeile;
  personen: Person[];
  vorschlag?: Person;
  onPersonen: (ids: string[]) => void;
  onSuche: () => void;
}

function Fotozeile({ zeile, personen, vorschlag, onPersonen, onSuche }: FotozeileProps) {
  const { name } = zeile.datei;
  const text = personen.length
    ? personen.map((p) => `${kurzName(p)} (${lebensjahre(p)})`).join(", ")
    : zeile.zuordnung.art === "vorhanden"
      ? "Dieses Foto gibt es schon. Wird übersprungen."
      : vorschlag
        ? `Ist das ${kurzName(vorschlag)}${lebensjahre(vorschlag) && ` (${lebensjahre(vorschlag)})`}? Noch nicht zugeordnet, wird sonst übersprungen.`
        : "Niemand zugeordnet. Wird übersprungen.";
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <img src={zeile.adresse} alt="" className="h-20 w-16 shrink-0 rounded-md object-cover" />
      <div className="min-w-[min(12rem,100%)] flex-1">
        <p className="leading-snug text-muted-foreground wrap-anywhere">{name}</p>
        <p className={cn("leading-snug", personen.length > 0 && "font-serif text-lg font-semibold")}>
          {personen.length > 0 && <Check aria-hidden="true" className="mr-1.5 inline size-5 text-primary" />}
          {text}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!personen.length && vorschlag && (
          <Button variant="outline" data-knopf="Ja, zuordnen" aria-label={`Ja, zuordnen: ${kurzName(vorschlag)} für ${name}`} onClick={() => onPersonen([vorschlag.id])}>
            Ja, zuordnen
          </Button>
        )}
        <Button variant="outline" aria-label={`${personen.length ? "Andere Person" : "Person wählen"} für ${name}`} onClick={onSuche}>
          {personen.length ? "Andere Person" : "Person wählen"}
        </Button>
        {personen.length > 0 && (
          <Button variant="ghost" aria-label={`${name} überspringen`} onClick={() => onPersonen([])}>Überspringen</Button>
        )}
      </div>
    </li>
  );
}
