import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router";
import { alleBearbeiter, gemeinsameDateien, ladeAus, ladeEin } from "@/drive/bearbeiter";
import type { Abgleich, Fernzustand } from "@/drive/abgleich";
import { DriveAblage } from "@/drive/ablage";
import { erneuere, kannErneuern, kommtVonAnmeldung, ladeGoogle, zugang } from "@/drive/anmeldung";
import * as ergaenzungen from "@/drive/ergaenzungen";
import { aktualisiereWennNoetig, darfTeilen, kennungVon, ladeAlleLinks, ladeLink, geaenderteGeschichten, ruheNoch, schalteLinkAb, speichereLink, type GeaenderteGeschichten } from "@/drive/familienlink";
import { aendereFunde, ladeFunde, ladeFundeintrag, legeFundeintraege } from "@/drive/funde";
import { gleicheFotosAb, holeDatei } from "@/drive/fotos";
import { ladeSicherung, sichere, sicherungen } from "@/drive/sicherung";
import { BriefkastenFehler } from "@/lib/briefkasten";
import { entferneLeseauftrag, gibLeseauftrag, holeLesebild, ladeLesungen } from "@/lib/lesen";
import { neuesGeheimnis } from "@/lib/umschlag";
import type { Fundstand } from "@/model/funde";
import type { Leseauftrag } from "@/model/lesung";
import type { Urheber } from "@/model/bearbeiten";
import type { Stammbaum } from "@/model/typen";
import { fotostand, verbindung } from "@/speicher/browser";
import type { Fotos } from "@/speicher/fotos";
import type { DriveZugang, Stand } from "@/stand/kontext";

const NEUER_VERSUCH = 30_000;
/** So oft höchstens von selbst in den Briefkasten schauen. */
const NACHSEHEN = 10 * 60_000;

/** Ein geöffnetes Formular hält eine Kopie der Person; ein Austausch darunter ginge beim Speichern verloren. */
export const keinFormularOffen = () => !/\/bearbeiten(\?|$)/.test(window.location.hash);

/** Verbindet nur, wenn das ohne Zutun des Nutzers geht. */
async function verbindeStill(abgleich: Abgleich) {
  if (keinFormularOffen() && (zugang() || (await erneuere()))) await abgleich.verbinde(keinFormularOffen);
}

const WARTE_HOECHSTENS = 15_000;

/** Beim allerersten Speichern ist die Datei noch unterwegs, während sich Seiten schon öffnen lassen. */
async function dateiInDrive(): Promise<string | undefined> {
  const ende = Date.now() + WARTE_HOECHSTENS;
  for (;;) {
    const id = (await verbindung.lade())?.dateiId;
    if (id || Date.now() > ende) return id;
    await new Promise((weiter) => setTimeout(weiter, 200));
  }
}

async function ordner(): Promise<string> {
  const id = await new DriveAblage(await dateiInDrive()).ordner();
  if (!id) throw new Error("Ordner fehlt");
  return id;
}

async function lesecode(): Promise<string> {
  const { code } = await ergaenzungen.lade(await ordner());
  if (!code) throw new BriefkastenFehler("code");
  return code;
}

async function datei(): Promise<string> {
  const dateiId = await dateiInDrive();
  if (!dateiId) throw new Error("Nicht verbunden");
  return dateiId;
}

/** Verbindet den Abgleich mit der Oberfläche. Ohne `abgleich` (Beispiel) geschieht nichts. */
export function useDrive(
  abgleich: Abgleich | undefined,
  baum: Stammbaum,
  fotos: Fotos,
  uebernimm: (baum: Stammbaum) => void,
  ersetze: Stand["ersetze"],
  urheber: () => Urheber,
): { bereit: boolean; drive?: DriveZugang } {
  const [zustand, setzeZustand] = useState<Fernzustand | undefined>(abgleich?.jetzt);
  // Ist die Anmeldung noch gültig, zuerst den neuesten Stand holen und erst dann anzeigen.
  const [bereit, setzeBereit] = useState(() => !abgleich || !(zugang() || kannErneuern()));

  useEffect(() => {
    if (!abgleich) return;
    abgleich.beobachte(setzeZustand, uebernimm);
    // Vorab laden, siehe `ladeGoogle`. Ein Fehler zeigt sich beim Klick.
    const beginne = async () => {
      if (zugang() || (await erneuere()) || kommtVonAnmeldung()) await abgleich.verbinde();
      else ladeGoogle().catch(() => {});
      setzeBereit(true);
    };
    void beginne();
    return () => abgleich.beobachte(() => {}, () => {});
  }, [abgleich, uebernimm]);

  useEffect(() => {
    if (!abgleich) return;
    const imHintergrund = () => {
      if (document.visibilityState === "hidden") abgleich.nochmal();
    };
    const online = () => {
      // Ohne Internet geöffnet, wurde noch gar nicht verbunden. Ein Anmeldefenster ginge ohne Klick nicht auf.
      if (abgleich.jetzt.stand === "getrennt" && abgleich.jetzt.email && (zugang() || kannErneuern())) void verbindeStill(abgleich);
      else abgleich.nochmal();
      ladeGoogle().catch(() => {});
    };
    document.addEventListener("visibilitychange", imHintergrund);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", imHintergrund);
      window.removeEventListener("online", online);
    };
  }, [abgleich]);

  // Mit dauerhafter Anmeldung geht es nach einer Störung von selbst weiter.
  useEffect(() => {
    if (!abgleich || zustand?.stand !== "getrennt" || !zustand.email || zustand.fehler || !kannErneuern()) return;
    const uhr = setInterval(() => void verbindeStill(abgleich), NEUER_VERSUCH);
    return () => clearInterval(uhr);
  }, [abgleich, zustand]);

  useEffect(() => {
    if (zustand?.stand !== "fehler") return;
    const uhr = setTimeout(() => abgleich?.nochmal(), NEUER_VERSUCH);
    return () => clearTimeout(uhr);
  }, [abgleich, zustand]);

  // Zwei Geräte haben gespeichert: zusammenführen, sobald kein Formular mehr offen ist.
  const { pathname } = useLocation();
  const zuKlaeren = zustand?.stand === "konflikt" && !zustand.streit && !zustand.ganz && !zustand.fehler;
  useEffect(() => {
    if (zuKlaeren && keinFormularOffen()) void abgleich?.klaere(urheber(), undefined, keinFormularOffen);
  }, [abgleich, zuKlaeren, pathname, urheber]);

  // Fotos nach dem Stammbaum: Er sagt, welche es gibt. Danach auch, wenn hier neue dazukommen.
  const offeneFotos = useSyncExternalStore(fotos.beobachte, fotos.anzahlOffen);
  const aktuell = useRef(baum);
  useEffect(() => {
    aktuell.current = baum;
  }, [baum]);
  const [runde, setzeRunde] = useState(0);
  const [neueAntworten, setzeNeueAntworten] = useState(0);
  const [leseauftraege, setzeLeseauftraege] = useState<Leseauftrag[]>([]);
  const [fundstand, setzeFundstand] = useState<Fundstand>();
  const [geaenderte, setzeGeaenderte] = useState<GeaenderteGeschichten[]>([]);
  const zuletztGeholt = useRef(0);
  const zuletztFunde = useRef(0);
  const [vertraute, setzeVertraute] = useState<ergaenzungen.Vertrauter[]>([]);
  const zaehle = useCallback((e: ergaenzungen.Ergaenzungen) => {
    setzeNeueAntworten(e.anfragen.filter(ergaenzungen.wartetEinzeln).length);
    return e;
  }, []);
  /** Wie `zaehle`, öffnet aber auch, was über Mitbau-Links gekommen ist. */
  const zaehleAlle = useCallback(async (e: ergaenzungen.Ergaenzungen) => {
    zaehle(e);
    if (e.anfragen.some((a) => a.vorschlag?.mitbau)) setzeVertraute(await ergaenzungen.ladeVertraute(await ordner(), e));
    return e;
  }, [zaehle]);
  const laeuft = useRef<Promise<void>>(Promise.resolve());
  const gespeichert = zustand?.stand === "gespeichert";
  useEffect(() => {
    if (!gespeichert) return;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    let vorbei = false;
    // Hintereinander, sonst würden zwei Durchgänge dieselbe Datei anlegen. Fehler zeigen die „Einstellungen“ als offene Fotos.
    laeuft.current = laeuft.current
      .then(async () => {
        // Auch hier warten: „Gespeichert“ kann einen Augenblick vor der gemerkten Verbindung kommen.
        const dateiId = await dateiInDrive();
        if (!dateiId) return;
        const { geteilt } = (await verbindung.lade()) ?? {};
        await gleicheFotosAb(dateiId, fotos, () => aktuell.current, fotostand, geteilt?.fotos);
        // Familien-Link und Ergänzungen führt nur der Eigentümer.
        if (geteilt) return;
        // Nach den Fotos, damit auch neue dabei sind.
        const ablage = await ordner();
        // Vor allem Weiteren, denn die Vorschläge stehen im Baum. Fehlen sie, soll das Übrige trotzdem weiterlaufen.
        if (Date.now() - zuletztFunde.current >= NACHSEHEN) {
          zuletztFunde.current = Date.now();
          await ladeFunde(ablage).then(setzeFundstand, () => {});
        }
        // Jede weitere Änderung beginnt diesen Durchgang neu und damit auch das Warten.
        const noch = ruheNoch(aktuell.current);
        if (noch && !vorbei) uhr = setTimeout(() => setzeRunde((r) => r + 1), noch);
        const { fern } = (await verbindung.lade()) ?? {};
        if (!noch && !vorbei && fern) setzeGeaenderte(await aktualisiereWennNoetig(dateiId, fern, ablage, aktuell.current, fotos, holeDatei));
        if (Date.now() - zuletztGeholt.current < NACHSEHEN) return;
        zuletztGeholt.current = Date.now();
        const { code } = await zaehleAlle(await ergaenzungen.hole(ablage));
        // Fehlt der Dienst noch oder antwortet er nicht, soll das Übrige nicht deshalb von vorn beginnen.
        if (code) await ladeLesungen(code).then(setzeLeseauftraege, () => {});
      })
      .catch(() => {
        if (!vorbei) uhr = setTimeout(() => setzeRunde((r) => r + 1), NEUER_VERSUCH);
      });
    return () => {
      vorbei = true;
      clearTimeout(uhr);
    };
  }, [gespeichert, offeneFotos, fotos, runde, zaehleAlle]);

  const stelleWiederHer = useCallback<DriveZugang["stelleWiederHer"]>(
    async (sicherung) => {
      const alt = await ladeSicherung(sicherung.id);
      await sichere(await ordner(), baum);
      ersetze("Sicherung wiederhergestellt", alt);
    },
    [baum, ersetze],
  );

  const drive = useMemo<DriveZugang | undefined>(
    () =>
      abgleich &&
      zustand && {
        ...zustand,
        verbinde: () => void abgleich.verbinde(keinFormularOffen),
        trenne: () => {
          // Sonst stünden die Vorschläge auch nach dem Wechsel in ein anderes Konto noch da.
          setzeFundstand(undefined);
          setzeVertraute([]);
          zuletztFunde.current = 0;
          void abgleich.trenne();
        },
        sicherungen: async () => sicherungen(await ordner()),
        sichereJetzt: async () => sichere(await ordner(), baum),
        stelleWiederHer,
        holeDatei,
        bearbeiter: {
          lade: async () => alleBearbeiter(await datei()),
          dateien: async () => gemeinsameDateien(await datei()),
          ladeEin: async (email) => ladeEin(await datei(), email),
          ladeAus: async (email) => ladeAus(await datei(), email),
        },
        familienlink: {
          geaenderte,
          lade: async (zweig) => ladeLink(await ordner(), zweig),
          alle: async () => ladeAlleLinks(await ordner()),
          speichere: async (angaben) => {
            const link = await speichereLink(await ordner(), aktuell.current, fotos, holeDatei, angaben, (await verbindung.lade())?.fern);
            // Mitbau-Links zeigen dieselben Geschichten und ziehen beim nächsten Durchgang nach.
            if (link.mitbau) return link;
            if (!kennungVon(link)) setzeRunde((r) => r + 1);
            const zweig = link.zweig?.personId;
            const personen = geaenderteGeschichten(aktuell.current, link);
            setzeGeaenderte((alt) => [...alt.filter((g) => g.zweig !== zweig), ...(personen.length ? [{ ...(zweig && { zweig }), personen }] : [])]);
            return link;
          },
          schalteAb: async (zweig) => {
            await schalteLinkAb(await ordner(), zweig);
            setzeGeaenderte((alt) => alt.filter((g) => g.zweig !== zweig));
          },
          darf: async () => {
            const dateiId = await dateiInDrive();
            return !!dateiId && darfTeilen(dateiId);
          },
        },
        ergaenzungen: {
          neue: neueAntworten,
          vertraute,
          lade: async () => {
            const dateiId = await dateiInDrive();
            return dateiId && (await darfTeilen(dateiId)) ? zaehleAlle(await ergaenzungen.lade(await ordner())) : undefined;
          },
          verbinde: async (code) => ergaenzungen.verbinde(await ordner(), code),
          bitte: async (neu) => ergaenzungen.bitte(await ordner(), neu),
          hole: async () => zaehleAlle(await ergaenzungen.hole(await ordner())),
          oeffne: async (geheim) => ergaenzungen.oeffne(await ordner(), geheim),
          erledige: async (geheim, neuigkeit) => {
            zaehle(await ergaenzungen.erledige(await ordner(), geheim, neuigkeit));
            // Damit Gäste bald erfahren, was aus ihrem Eintrag wurde, auch wenn sich im Stammbaum nichts geändert hat.
            setzeRunde((r) => r + 1);
          },
          entscheide: async (mitbauId, was) => {
            await zaehleAlle(await ergaenzungen.entscheide(await ordner(), mitbauId, was));
            setzeRunde((r) => r + 1);
          },
          legeNochmalVor: async (brief) => zaehleAlle(await ergaenzungen.legeNochmalVor(await ordner(), brief)),
          entferneNeuigkeit: async (brief) => {
            const stand = await ergaenzungen.entferneNeuigkeit(await ordner(), brief);
            setzeRunde((r) => r + 1);
            return stand;
          },
          zieheZurueck: async (geheim) => zaehle(await ergaenzungen.zieheZurueck(await ordner(), geheim)),
        },
        funde: {
          stand: fundstand,
          lade: async () => {
            const dateiId = await dateiInDrive();
            const da = dateiId && (await darfTeilen(dateiId)) ? await ladeFunde(await ordner()) : undefined;
            setzeFundstand(da);
            return da;
          },
          aendere: async (wandle) => {
            const neu = await aendereFunde(await ordner(), wandle);
            setzeFundstand(neu);
            return neu;
          },
          legeEintraege: async (eintraege, onFortschritt) => legeFundeintraege(await ordner(), eintraege, onFortschritt),
          eintrag: async (schluessel) => ladeFundeintrag(await ordner(), schluessel),
        },
        lesen: {
          auftraege: leseauftraege,
          lade: async () => {
            const { code } = await ergaenzungen.lade(await ordner());
            if (!code) return undefined;
            const liste = await ladeLesungen(code);
            setzeLeseauftraege(liste);
            return liste;
          },
          gib: async (auftrag, bild) => {
            const neu = await gibLeseauftrag(neuesGeheimnis(), auftrag, bild, await lesecode());
            setzeLeseauftraege((alt) => [...alt, neu]);
          },
          bild: async (id) => holeLesebild(id, await lesecode()),
          entferne: async (id) => {
            await entferneLeseauftrag(id, await lesecode());
            setzeLeseauftraege((alt) => alt.filter((a) => a.id !== id));
          },
        },
      },
    [abgleich, zustand, baum, fotos, stelleWiederHer, neueAntworten, vertraute, leseauftraege, fundstand, geaenderte, zaehle, zaehleAlle],
  );
  return { bereit, drive };
}
