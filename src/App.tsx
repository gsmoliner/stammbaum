import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { matchPath, Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import { Rahmen } from "@/components/Rahmen";
import { Button } from "@/components/ui/button";
import { Abgleich } from "@/drive/abgleich";
import { DriveAblage } from "@/drive/ablage";
import { AnmeldungFehlt, kommtVonAnmeldung, ladeGoogle } from "@/drive/anmeldung";
import { driveUmgebung } from "@/drive/umgebung";
import type { Hinweis } from "@/gedcom/import";
import { oeffneBestand } from "@/lib/bestand";
import { beginneAnfangshilfe } from "@/lib/ersteschritte";
import { gastAmGeraet, gastImFenster } from "@/lib/gast";
import { hashMitPruefliste, zieheUm } from "@/lib/umzug";
import { behalteFotos } from "@/model/fotos";
import type { Stammbaum } from "@/model/typen";
import { Unlesbar } from "@/speicher/ablage";
import { bestand, browserAblage, browserFotolager, pruefliste, verbindung, type Verbindung } from "@/speicher/browser";
import { Fotos } from "@/speicher/fotos";
import { Schreiber } from "@/speicher/schreiber";
import { useStand } from "@/stand/kontext";
import { Mitbauen } from "@/stand/Mitbauen";
import { StandAnbieter } from "@/stand/StandAnbieter";
import { Anzeigeseite } from "@/views/Anzeigeseite";
import { AntwortPruefen } from "@/views/AntwortPruefen";
import { Anfang } from "@/views/Anfang";
import { Aelteste } from "@/views/Aelteste";
import { AllePersonen } from "@/views/AllePersonen";
import { Auswertung } from "@/views/Auswertung";
import { Bitten } from "@/views/Bitten";
import { Einlesen } from "@/views/Einlesen";
import { Ergaenzen } from "@/views/Ergaenzen";
import { Ergaenzungen } from "@/views/Ergaenzungen";
import { FamilienLink } from "@/views/FamilienLink";
import { Einstellungen } from "@/views/Einstellungen";
import { FotosEinlesen } from "@/views/FotosEinlesen";
import { Gast } from "@/views/Gast";
import { Gastseite } from "@/views/Gastseite";
import { Luecken } from "@/views/Luecken";
import { Mehr } from "@/views/Mehr";
import { MitbauLink } from "@/views/MitbauLink";
import { MitbauPruefen } from "@/views/MitbauPruefen";
import { Orte } from "@/views/Orte";
import { Personenkarte } from "@/views/Personenkarte";
import { Pruefliste } from "@/views/Pruefliste";
import { Verlauf } from "@/views/Verlauf";
import { Verwandt } from "@/views/Verwandt";
import { Startseite } from "@/views/Startseite";
import { Bearbeiter } from "@/views/Bearbeiter";
import { Mitarbeit } from "@/views/Mitarbeit";
import { Einzug, Umzugsleiste, Weiterleitung } from "@/views/Umzug";
import { Zeitleiste } from "@/views/Zeitleiste";
import { Zusammen } from "@/views/Zusammen";
import { SicherungZurueckspielen } from "@/views/SicherungZurueckspielen";
import { Vorschlagen } from "@/views/Vorschlagen";
import { Vulgonamen } from "@/views/Vulgonamen";
import { Willkommen } from "@/views/Willkommen";
import muster from "../tests/fixtures/familie-muster.json";

// Formular und Zeichenbibliotheken erst laden, wenn sie gebraucht werden.
const Bearbeiten = lazy(async () => ({ default: (await import("@/views/Bearbeiten")).Bearbeiten }));
const Funde = lazy(async () => ({ default: (await import("@/views/Funde")).Funde }));
const EintragVorlesen = lazy(async () => ({ default: (await import("@/views/EintragVorlesen")).EintragVorlesen }));
const Diashow = lazy(async () => ({ default: (await import("@/views/Diashow")).Diashow }));
const Film = lazy(async () => ({ default: (await import("@/views/Film")).Film }));
const Kette = lazy(async () => ({ default: (await import("@/views/Kette")).Kette }));
const Fotowand = lazy(async () => ({ default: (await import("@/views/Fotowand")).Fotowand }));
const Zahlen = lazy(async () => ({ default: (await import("@/views/Zahlen")).Zahlen }));
const Geburtstagskalender = lazy(async () => ({ default: (await import("@/views/Geburtstagskalender")).Geburtstagskalender }));
const Familienbuch = lazy(async () => ({ default: (await import("@/views/Familienbuch")).Familienbuch }));
const OrtZuordnen = lazy(async () => ({ default: (await import("@/views/OrtZuordnen")).OrtZuordnen }));
const Hoefe = lazy(async () => ({ default: (await import("@/views/Hoefe")).Hoefe }));
const Hofseite = lazy(async () => ({ default: (await import("@/views/Hofseite")).Hofseite }));
const Karte = lazy(async () => ({ default: (await import("@/views/Karte")).Karte }));
const Faecher = lazy(async () => ({ default: (await import("@/views/Faecher")).Faecher }));
const Posterdruck = lazy(async () => ({ default: (await import("@/views/Posterdruck")).Posterdruck }));
const Gesamtansicht = lazy(async () => ({ default: (await import("@/views/Gesamtansicht")).Gesamtansicht }));
const Baumansicht = lazy(async () => ({ default: (await import("@/views/Baumansicht")).Baumansicht }));

const BEISPIEL = "beispiel";
const eigeneFotos = new Fotos(browserFotolager);
const beispielFotos = new Fotos();

export function App() {
  // Gilt nur für dieses Fenster und übersteht dort das Neuladen.
  const [beispiel, setzeBeispiel] = useState(() => sessionStorage.getItem(BEISPIEL) === "1");
  const navigiere = useNavigate();
  const { pathname } = useLocation();
  // Adresse eines Familien-Links. Er gilt danach für dieses Fenster, auch auf den anderen Seiten.
  const link = matchPath("/f/:datei", pathname)?.params.datei;
  const [gast, setzeGast] = useState(() => link ?? gastImFenster()?.dateiId);
  if (link && link !== gast) setzeGast(link);
  const verlasse = useCallback(() => {
    setzeGast(undefined);
    void navigiere("/");
  }, [navigiere]);
  const wechsle = useCallback(() => {
    if (beispiel) sessionStorage.removeItem(BEISPIEL);
    else sessionStorage.setItem(BEISPIEL, "1");
    setzeBeispiel(!beispiel);
    void navigiere("/");
  }, [beispiel, navigiere]);

  // Formular für Verwandte. Es braucht weder Stammbaum noch Anmeldung und lässt beides unberührt.
  const bitte = matchPath("/e/:geheim", pathname)?.params.geheim;
  const einladung = matchPath("/gemeinsam/:ids", pathname)?.params.ids;
  const eingeladen = useMemo(() => einladung?.split("."), [einladung]);
  const umzug = zieheUm();
  // Wer nur über einen Link liest, hat hier nichts gespeichert, was verloren gehen könnte.
  if (umzug && (bitte || gast)) return <Weiterleitung hash={bitte ? `#/e/${bitte}` : `#/f/${gast}`} />;
  const mitgebracht = matchPath("/umzug/:liste", pathname)?.params.liste;
  if (mitgebracht) return <Einzug liste={mitgebracht} />;
  if (eingeladen) return <Mitarbeit ids={eingeladen} />;
  if (bitte) return <Ergaenzen key={bitte} geheim={bitte} />;
  if (gast) return <Gast key={gast} dateiId={gast} onVerlassen={verlasse}><Ansichten /></Gast>;
  return beispiel && !umzug ? (
    <StandAnbieter key="beispiel" anfang={muster as unknown as Stammbaum} fotos={beispielFotos} onWechsel={wechsle}>
      <Ansichten />
    </StandAnbieter>
  ) : (
    <Eigener onBeispiel={wechsle} onGast={setzeGast} />
  );
}

type Sitzung =
  | { art: "laedt" }
  | { art: "weiter"; hash: string }
  | { art: "leer"; fehler?: string; email?: string; wartet?: boolean }
  | { art: "fehler"; unlesbar: boolean }
  | { art: "offen"; nummer: number; baum: Stammbaum; hinweise: Hinweis[]; schreiber: Schreiber; abgleich: Abgleich };

/** Während der Anmeldung lässt sich schon beginnen. Ihre späte Antwort darf den geöffneten Stammbaum nicht verdrängen. */
const wennLeer = (neu: Sitzung) => (jetzt: Sitzung) => (jetzt.art === "leer" ? neu : jetzt);

let nummer = 0;

const oeffne = (baum: Stammbaum, version: string, hinweise: Hinweis[], verbunden?: Verbindung): Sitzung => ({
  art: "offen",
  nummer: ++nummer,
  baum,
  hinweise,
  schreiber: new Schreiber(browserAblage, version),
  abgleich: new Abgleich(driveUmgebung, { baum, version }, verbunden),
});

async function ladeSitzung(): Promise<Sitzung> {
  try {
    const geladen = await browserAblage.lade();
    if (!geladen && bestand === "geteilt") {
      // Hier entsteht nie ein neuer Stammbaum; zurück zum eigenen.
      oeffneBestand("eigen");
      return { art: "laedt" };
    }
    if (!geladen) return zieheUm() && !gastAmGeraet() ? { art: "weiter", hash: window.location.hash } : { art: "leer" };
    const [hinweise, verbunden] = [await pruefliste.lade(), await verbindung.lade()];
    if (zieheUm() && verbunden?.lokal === geladen.version) {
      await eigeneFotos.oeffne();
      if (!eigeneFotos.anzahlOffen()) return { art: "weiter", hash: hashMitPruefliste(hinweise, window.location.hash) };
    }
    return oeffne(geladen.baum, geladen.version, hinweise, verbunden);
  } catch (e) {
    // Nie wie „leer“ behandeln: Sonst würde ein Neubeginn vorhandene Daten überschreiben.
    return { art: "fehler", unlesbar: e instanceof Unlesbar };
  }
}

/** Der eigene Stammbaum: laden, beim ersten Mal anlegen, dann anzeigen. */
function Eigener({ onBeispiel, onGast }: { onBeispiel: () => void; onGast: (dateiId: string) => void }) {
  const [sitzung, setzeSitzung] = useState<Sitzung>({ art: "laedt" });
  const navigiere = useNavigate();
  const lade = useCallback(() => void ladeSitzung().then(setzeSitzung), []);
  useEffect(lade, [lade]);

  // Vorab laden, siehe `ladeGoogle`. Ein Fehler zeigt sich beim Klick.
  const leer = sitzung.art === "leer";
  // Wer hier nur über einen Link liest und die Seite ohne ihn öffnet, etwa per Lesezeichen, kommt wieder dorthin.
  useEffect(() => {
    const letzter = leer && gastAmGeraet();
    if (letzter) onGast(letzter.dateiId);
  }, [leer, onGast]);
  useEffect(() => {
    if (leer) ladeGoogle().catch(() => {});
  }, [leer]);

  const melde = async () => {
    setzeSitzung({ art: "leer", wartet: true });
    try {
      if (!driveUmgebung.angemeldet()) await driveUmgebung.meldeAn();
      const email = await driveUmgebung.email();
      const ablage = new DriveAblage();
      const fern = await ablage.lade();
      if (!fern) return setzeSitzung(wennLeer({ art: "leer", email }));
      const lokal = await browserAblage.speichere(fern.baum, undefined);
      const verbunden = { email, dateiId: ablage.dateiId!, fern: fern.version, lokal };
      await verbindung.speichere(verbunden);
      setzeSitzung(wennLeer(oeffne(fern.baum, lokal, await pruefliste.lade(), verbunden)));
    } catch (e) {
      const text =
        e instanceof AnmeldungFehlt ? e.message
        : e instanceof Unlesbar ? "Die Datei in Google Drive kann diese Fassung der App nicht lesen."
        : "Google Drive ist gerade nicht erreichbar. Bitte versuche es noch einmal.";
      setzeSitzung(wennLeer({ art: "leer", fehler: text }));
    }
  };

  // Zurück von der Anmeldeseite: dort weitermachen, wo der Klick auf „Mit Google anmelden“ war.
  const fortsetzen = leer && kommtVonAnmeldung();
  useEffect(() => {
    if (!fortsetzen) return;
    const uhr = setTimeout(() => void melde());
    return () => clearTimeout(uhr);
    // Nur einmal; `melde` verbraucht die Rückkehr.
  }, [fortsetzen]);

  const beginne = async (baum: Stammbaum, hinweise: Hinweis[]) => {
    const neu = !Object.keys(baum.personen).length;
    try {
      const version = await browserAblage.speichere(baum, undefined);
      await pruefliste.speichere(hinweise);
      // Bitte an den Browser, die Daten bei Platzmangel nicht von selbst zu löschen.
      void navigator.storage?.persist?.();
      if (neu) beginneAnfangshilfe(baum);
      setzeSitzung(oeffne(baum, version, hinweise));
      void navigiere(neu ? "/anfang" : "/");
    } catch {
      setzeSitzung({ art: "leer", fehler: "Das Speichern hat nicht geklappt. Bitte lade die Seite neu und versuche es noch einmal." });
    }
  };

  switch (sitzung.art) {
    case "laedt":
      return <Laedt />;
    case "weiter":
      return <Weiterleitung hash={sitzung.hash} />;
    case "leer":
      return (
        <Willkommen
          onBeginn={(b, h) => void beginne(b, h)}
          onBeispiel={onBeispiel}
          onAnmelden={() => void melde()}
          wartet={!!sitzung.wartet}
          email={sitzung.email}
          fehler={sitzung.fehler}
          fotos={eigeneFotos}
        />
      );
    case "fehler":
      return (
        <Meldung titel="Der Stammbaum lässt sich nicht öffnen">
          <p>
            {sitzung.unlesbar
              ? "Er wurde mit einer neueren Fassung der App gespeichert. Bitte lade die Seite neu. Deine Daten bleiben unverändert."
              : "Der Speicher dieses Browsers ist gerade nicht erreichbar. Im privaten Fenster ist er oft gesperrt. Deine Daten bleiben unverändert."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={() => window.location.reload()}>Seite neu laden</Button>
            <Button variant="outline" onClick={onBeispiel}>Beispiel ansehen</Button>
          </div>
        </Meldung>
      );
    case "offen":
      return (
        <StandAnbieter
          key={sitzung.nummer}
          anfang={sitzung.baum}
          offen={sitzung.hinweise}
          schreiber={sitzung.schreiber}
          abgleich={sitzung.abgleich}
          fotos={eigeneFotos}
          onWechsel={onBeispiel}
          onNeuLaden={lade}
        >
          {zieheUm() && <Umzugsleiste />}
          <Ansichten />
        </StandAnbieter>
      );
  }
}

function Laedt() {
  return <p role="status" className="p-8 text-muted-foreground">Wird geladen …</p>;
}

function Meldung({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 text-lg sm:px-8">
      <h1 className="mb-3 text-3xl font-semibold">{titel}</h1>
      {children}
    </main>
  );
}

function Ansichten() {
  const { beispiel, gast } = useStand();
  const seiten = (
    <Rahmen>
      <Suspense fallback={<Laedt />}>
        <Routes>
          <Route path="/" element={gast ? <Gastseite /> : <Startseite />} />
          <Route path="/person/:id" element={<Personenkarte />} />
          <Route path="/diashow/:id?" element={<Diashow />} />
          <Route path="/film/:id?" element={<Film />} />
          <Route path="/kette/:id?/:ziel?" element={<Kette />} />
          <Route path="/fotowand" element={<Fotowand />} />
          <Route path="/zahlen" element={<Zahlen />} />
          <Route path="/baum/alle" element={<Mitbauen><Gesamtansicht /></Mitbauen>} />
          <Route path="/poster" element={<Posterdruck />} />
          <Route path="/personen" element={<AllePersonen />} />
          <Route path="/baum/:id?" element={<Mitbauen><Baumansicht /></Mitbauen>} />
          <Route path="/verwandt/:a?/:b?" element={<Verwandt />} />
          <Route path="/aelteste/:id?" element={<Aelteste />} />
          <Route path="/faecher/:id?" element={<Faecher />} />
          <Route path="/zeitleiste/:id?" element={<Zeitleiste />} />
          <Route path="/karte" element={<Karte />} />
          <Route path="/buch/:id?" element={<Familienbuch />} />
          <Route path="/anzeige" element={<Anzeigeseite />} />
          <Route path="/mehr" element={<Mehr />} />
          {gast?.schlitz && <Route path="/vorschlagen/:id" element={<Vorschlagen schlitz={gast.schlitz} />} />}
          {!gast && (
            <>
              <Route path="/bearbeiter" element={<Bearbeiter />} />
              <Route path="/person/:id/bearbeiten" element={<Bearbeiten />} />
              <Route path="/anfang/:schritt?" element={<Anfang />} />
              <Route path="/hoefe" element={<Hoefe />} />
              <Route path="/hof/:name" element={<Hofseite />} />
              <Route path="/geburtstage" element={<Geburtstagskalender />} />
              <Route path="/luecken" element={<Luecken />} />
              <Route path="/zusammen" element={<Zusammen />} />
              <Route path="/teilen/:id?" element={<FamilienLink />} />
              <Route path="/teilen/mitbau/:id" element={<MitbauLink />} />
              <Route path="/mitbau/:id" element={<MitbauPruefen />} />
              <Route path="/bitten/:id" element={<Bitten />} />
              <Route path="/ergaenzungen" element={<Ergaenzungen />} />
              <Route path="/ergaenzungen/:geheim" element={<AntwortPruefen />} />
              <Route path="/funde/:gruppe?" element={<Funde />} />
              <Route path="/vorlesen/:id" element={<EintragVorlesen />} />
              <Route path="/auswertung" element={<Auswertung />} />
              <Route path="/verlauf" element={<Verlauf />} />
              <Route path="/vulgonamen" element={<Vulgonamen />} />
              <Route path="/orte" element={<Orte />} />
              <Route path="/orte/:schluessel" element={<OrtZuordnen />} />
              <Route path="/einstellungen" element={<Einstellungen />} />
              {/* Hieß bis 0.52.0 so; alte Lesezeichen sollen weiter passen. */}
              <Route path="/daten" element={<Navigate to="/einstellungen" replace />} />
              <Route path="/fotos" element={<FotosEinlesen />} />
              <Route path="/pruefliste" element={<Pruefliste />} />
            </>
          )}
          {!beispiel && !gast && <Route path="/einlesen" element={<NeuEinlesen />} />}
          {!beispiel && !gast && <Route path="/zurueckspielen" element={<Zurueckspielen />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Rahmen>
  );
  // Wer mitbaut, arbeitet auf jeder Seite mit seinen neuen Personen weiter, nicht nur im Stammbaum.
  return gast?.mitbau ? <Mitbauen>{seiten}</Mitbauen> : seiten;
}

function NeuEinlesen() {
  const { baum, ersetze } = useStand();
  const navigiere = useNavigate();
  return (
    <Einlesen
      bisher={baum}
      onAbbrechen={() => void navigiere("/einstellungen")}
      onFertig={(neu, hinweise) => {
        ersetze("Stammbaum eingelesen", behalteFotos(neu, baum), hinweise);
        void navigiere("/");
      }}
    />
  );
}

function Zurueckspielen() {
  const { baum, ersetze, fotos, drive } = useStand();
  const navigiere = useNavigate();
  const verbunden = !!drive && ["gespeichert", "speichert"].includes(drive.stand);
  if (drive?.geteiltVon) return <Navigate to="/einstellungen" replace />;
  return (
    <SicherungZurueckspielen
      bisher={baum}
      fotos={fotos}
      sichereVorher={verbunden ? drive.sichereJetzt : undefined}
      onAbbrechen={() => void navigiere("/einstellungen")}
      onFertig={(neu) => {
        const derselbe = Object.keys(neu.personen).some((id) => id in baum.personen);
        ersetze("Sicherung zurückgespielt", neu, derselbe ? undefined : []);
        void navigiere("/");
      }}
    />
  );
}
