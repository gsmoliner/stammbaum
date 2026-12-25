import { FolderCheck, LogIn } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { DriveAblage } from "@/drive/ablage";
import { AnmeldungFehlt, kommtVonAnmeldung, ladeGoogle, meldeAn, vergissZugang, zugang } from "@/drive/anmeldung";
import { waehleDateien } from "@/drive/auswahl";
import { nichtOffen } from "@/drive/bearbeiter";
import { angaben, eigeneEmail } from "@/drive/dateien";
import { oeffneBestand } from "@/lib/bestand";
import { Unlesbar } from "@/speicher/ablage";
import { andererStammbaum, bestand, legeGeteiltenAn, verbindung } from "@/speicher/browser";

type Lage = "prueft" | "anmelden" | "waehlen" | "schon" | "anderer" | "eigener";

/** Ziel des Einladungslinks: anmelden, Dateien einmal auswählen, fertig. Der eigene Stammbaum bleibt daneben liegen. */
export function Mitarbeit({ ids }: { ids: string[] }) {
  const [lage, setzeLage] = useState<Lage>("prueft");
  const [email, setzeEmail] = useState("");
  const [fehler, setzeFehler] = useState("");
  const [fehlen, setzeFehlen] = useState(ids.length);
  const [wartet, setzeWartet] = useState(false);

  useEffect(() => {
    // Vorab laden, siehe `ladeGoogle`. Ein Fehler zeigt sich beim Klick.
    ladeGoogle().catch(() => {});
    void (async () => {
      const hier = await verbindung.lade().catch(() => undefined);
      const da = bestand === "geteilt" ? hier : (await andererStammbaum().catch(() => undefined))?.verbindung;
      setzeLage(da ? (da.dateiId === ids[0] ? "schon" : "anderer") : hier?.dateiId === ids[0] ? "eigener" : "anmelden");
    })();
  }, [ids]);

  const tu = async (arbeit: () => Promise<void>) => {
    setzeWartet(true);
    setzeFehler("");
    try {
      await arbeit();
    } catch (e) {
      if (!zugang()) setzeLage("anmelden");
      setzeFehler(
        e instanceof AnmeldungFehlt ? e.message
        : e instanceof Unlesbar ? "Der Stammbaum wurde mit einer neueren Fassung der App gespeichert. Bitte lade die Seite neu."
        : "Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.",
      );
    }
    setzeWartet(false);
  };

  /** Übernimmt den Stammbaum, sobald dieses Konto alle Dateien öffnen darf. */
  const versuche = async () => {
    const wer = await eigeneEmail();
    setzeEmail(wer);
    const zu = await nichtOffen(ids);
    setzeFehlen(zu.length);
    if (zu.length) return setzeLage("waehlen");
    const [dateiId, ...fotos] = ids;
    const { owners, ownedByMe } = await angaben(dateiId!);
    if (ownedByMe) return setzeLage("eigener");
    const geladen = await new DriveAblage(dateiId).lade();
    const von = owners?.[0]?.displayName || owners?.[0]?.emailAddress || "jemand anderem";
    await legeGeteiltenAn(geladen!.baum, { email: wer, dateiId: dateiId!, fern: geladen!.version, geteilt: { von, fotos } });
    oeffneBestand("geteilt");
  };
  const melde = () =>
    tu(async () => {
      if (!zugang()) await meldeAn();
      await versuche();
    });
  // Zurück von der Anmeldeseite: gleich weitermachen.
  const fortsetzen = lage === "anmelden" && kommtVonAnmeldung();
  useEffect(() => {
    if (!fortsetzen) return;
    const uhr = setTimeout(() => void melde());
    return () => clearTimeout(uhr);
    // Nur einmal; `melde` verbraucht die Rückkehr.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fortsetzen]);
  const waehle = () =>
    tu(async () => {
      await waehleDateien(ids, "Bitte alle Dateien auswählen");
      await versuche();
    });

  const meldung = <p role="alert" className="mt-3 font-medium text-destructive empty:hidden">{fehler}</p>;
  if (lage === "prueft") return <Seite titel="Einen Moment …"><p role="status">Die Einladung wird geprüft.</p></Seite>;
  if (lage === "eigener") {
    return <Seite titel="Das ist dein eigener Stammbaum"><p>Dieser Link ist für die Eingeladenen. Du brauchst ihn nicht.</p><Button className="mt-4" onClick={() => oeffneBestand("eigen")}>Zum Stammbaum</Button></Seite>;
  }
  if (lage === "schon") {
    return <Seite titel="Du arbeitest hier schon mit"><p>Der gemeinsame Stammbaum liegt auf diesem Gerät.</p><Button className="mt-4" onClick={() => oeffneBestand("geteilt")}>Öffnen</Button></Seite>;
  }
  if (lage === "anderer") {
    return (
      <Seite titel="Hier liegt schon ein geteilter Stammbaum">
        <p>Auf einem Gerät geht nur ein geteilter Stammbaum. Öffne den bisherigen, entferne ihn in den „Einstellungen“ von diesem Gerät und öffne den Link dann noch einmal.</p>
        <Button className="mt-4" onClick={() => oeffneBestand("geteilt")}>Bisherigen öffnen</Button>
      </Seite>
    );
  }
  if (lage === "waehlen") {
    return (
      <Seite titel="Noch ein Schritt">
        <p>Du bist als {email} angemeldet. Google fragt jetzt einmal, welche Dateien die App öffnen darf.</p>
        <ol className="mt-3 list-decimal space-y-1 pl-6">
          <li>Klick auf „Dateien auswählen“.</li>
          <li>Markiere <strong>alle {ids.length} Dateien</strong>, am PC mit gedrückter Umschalttaste.</li>
          <li>Bestätige mit „Auswählen“.</li>
        </ol>
        {fehlen < ids.length && <p role="status" className="mt-3 font-medium">{fehlen === 1 ? "Eine Datei fehlt" : `${fehlen} Dateien fehlen`} noch. Bitte wähle noch einmal aus.</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button size="lg" disabled={wartet} onClick={() => void waehle()}><FolderCheck aria-hidden="true" />{wartet ? "Bitte warten …" : "Dateien auswählen"}</Button>
          <Button size="lg" variant="outline" disabled={wartet} onClick={() => { vergissZugang(); void melde(); }}>Anderes Konto</Button>
        </div>
        {meldung}
        <p className="mt-4 text-muted-foreground">Ist die Auswahl leer, bist du mit einem anderen Konto angemeldet als dem eingeladenen.</p>
      </Seite>
    );
  }
  return (
    <Seite titel="Gemeinsam am Stammbaum">
      <p>Du bist eingeladen, einen Stammbaum mitzubearbeiten. Melde dich mit dem Google-Konto an, das eingeladen wurde. Ein eigener Stammbaum auf diesem Gerät bleibt unverändert.</p>
      <Button size="lg" className="mt-5" disabled={wartet} onClick={() => void melde()}><LogIn aria-hidden="true" />{wartet ? "Bitte warten …" : "Mit Google anmelden"}</Button>
      {meldung}
    </Seite>
  );
}

function Seite({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 text-lg sm:px-8 lg:py-20">
      <h1 className="mb-3 text-4xl font-semibold">{titel}</h1>
      {children}
    </main>
  );
}
