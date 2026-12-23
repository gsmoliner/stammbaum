import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DriveFehler, meldeAn, vergissZugang, zugang } from "@/drive/anmeldung";
import { waehleFreigegebenes } from "@/drive/auswahl";
import { angaben, eigeneEmail, gibFrei, inhalt, JSON_ART, ladeHoch, legeOrdnerAn, ORDNER, suche } from "@/drive/dateien";

const ORDNERNAME = "Stammbaum-Freigabetest";

interface Zeile {
  text: string;
  gut: boolean;
}

/**
 * Vorübergehende Seite für den Betreuer: Klärt mit zwei echten Google-Konten, was eine Auswahl in der Dateiauswahl
 * freischaltet. Davon hängt ab, wie Bearbeiter später eingeladen werden. Nur erfundene Inhalte, nirgends verlinkt.
 */
export function Freigabetest() {
  const [email, setzeEmail] = useState<string>();
  const [zweites, setzeZweites] = useState("");
  const [zeilen, setzeZeilen] = useState<Zeile[]>([]);
  const [arbeitet, setzeArbeitet] = useState(false);

  const melde = (text: string, gut: boolean) => setzeZeilen((alt) => [...alt, { text, gut }]);

  const versuche = async (text: string, tu: () => Promise<string | void>) => {
    try {
      melde([text, await tu()].filter(Boolean).join(": "), true);
      return true;
    } catch (e) {
      melde(`${text}: ${e instanceof DriveFehler ? `Fehler ${e.status}` : (e as Error).message}`, false);
      return false;
    }
  };

  const starte = (arbeit: () => Promise<void>) => async () => {
    setzeArbeitet(true);
    try {
      await arbeit();
    } catch (e) {
      melde((e as Error).message, false);
    }
    setzeArbeitet(false);
  };

  const anmelden = starte(async () => {
    if (!zugang()) await meldeAn();
    setzeEmail(await eigeneEmail());
  });

  const anlegen = starte(async () => {
    let ordner = "";
    const ok = await versuche("Testordner mit zwei Dateien angelegt", async () => {
      ordner = (await legeOrdnerAn(ORDNERNAME)).id;
      await ladeHoch({ name: "test-daten.json", parents: [ordner] }, `{"test":"Familie Muster"}`, JSON_ART);
      await ladeHoch({ name: "test-foto.svg", parents: [ordner] }, `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>`, "image/svg+xml");
    });
    if (ok) await versuche(`Für ${zweites.trim()} freigegeben`, () => gibFrei(ordner, zweites.trim()));
  });

  const pruefeDatei = async (id: string, name: string) => {
    await versuche(`„${name}“ lesen`, async () => void (await inhalt(id)));
    if (name.endsWith(".json")) {
      await versuche(`„${name}“ speichern`, async () => void (await ladeHoch({}, `{"test":"geändert"}`, JSON_ART, id)));
      await versuche(`Ordner von „${name}“ sichtbar`, async () => ((await angaben(id)).parents?.length ? "ja" : "nein"));
    }
  };

  const mitOrdner = starte(async () => {
    const [ordner] = await waehleFreigegebenes("ordner", `Ordner „${ORDNERNAME}“ wählen`);
    if (!ordner) return melde("Auswahl abgebrochen", false);
    melde(`Ordner „${ordner.name}“ gewählt`, true);
    await versuche("Dateien im Ordner sehen", async () => {
      const dateien = await suche({ ordner: ordner.id });
      if (!dateien.length) throw new Error("keine sichtbar");
      for (const d of dateien) await pruefeDatei(d.id, d.name);
      return `${dateien.length} sichtbar`;
    });
    await versuche("Neue Datei im Ordner anlegen", async () => void (await ladeHoch({ name: "test-neu.json", parents: [ordner.id] }, "{}", JSON_ART)));
  });

  const mitDateien = starte(async () => {
    const dateien = await waehleFreigegebenes("dateien", "Beide Testdateien wählen");
    if (!dateien.length) return melde("Auswahl abgebrochen", false);
    for (const d of dateien) await pruefeDatei(d.id, d.name);
  });

  const nachsehen = starte(async () => {
    const ordner = await suche({ name: ORDNERNAME, art: ORDNER });
    if (!ordner.length) return melde("Dieses Konto hat keinen Testordner angelegt", false);
    for (const { id } of ordner) {
      const dateien = await suche({ ordner: id });
      const fremde = dateien.filter((d) => d.name === "test-neu.json").length;
      melde(`${dateien.length} Dateien sichtbar, davon ${fremde} vom zweiten Konto angelegt`, fremde > 0);
      for (const d of dateien) {
        await versuche(`„${d.name}“ lesen`, async () =>
          d.name === "test-daten.json" && (await inhalt(d.id)).includes("geändert") ? "Änderung vom zweiten Konto ist da" : void (await inhalt(d.id)),
        );
      }
    }
  });

  const abmelden = () => {
    vergissZugang();
    setzeEmail(undefined);
    setzeZeilen([]);
  };

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:px-8">
      <h1 className="text-3xl font-semibold">Freigabe-Test</h1>
      <p>
        Prüft mit zwei Google-Konten, ob freigegebene Dateien für die App erreichbar sind. Es werden nur erfundene
        Testdateien angelegt. Den Ordner „{ORDNERNAME}“ kannst du danach in Google Drive löschen.
      </p>
      {email ? (
        <p className="flex flex-wrap items-center gap-3">
          Angemeldet als {email}
          <Button variant="outline" onClick={abmelden}>Anderes Konto</Button>
        </p>
      ) : (
        <Button className="justify-self-start" disabled={arbeitet} onClick={() => void anmelden()}>Mit Google anmelden</Button>
      )}
      {email && (
        <>
          <section className="grid gap-3 rounded-xl border bg-card p-5">
            <h2 className="text-2xl font-semibold">Schritt 1: mit dem ersten Konto</h2>
            <Label htmlFor="zweites">E-Mail-Adresse des zweiten Kontos</Label>
            <Input id="zweites" type="email" value={zweites} onChange={(e) => setzeZweites(e.target.value)} />
            <p className="text-muted-foreground">Google schickt an diese Adresse eine Nachricht über die Freigabe.</p>
            <Button className="justify-self-start" disabled={arbeitet || !zweites.includes("@")} onClick={() => void anlegen()}>
              Testordner anlegen und freigeben
            </Button>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-5">
            <h2 className="text-2xl font-semibold">Schritt 2: mit dem zweiten Konto</h2>
            <p>Zuerst den Ordner wählen, dann darin „test-daten.json“ und „test-foto.svg“.</p>
            <div className="flex flex-wrap gap-3">
              <Button disabled={arbeitet} onClick={() => void mitOrdner()}>a) Ordner wählen</Button>
              <Button disabled={arbeitet} onClick={() => void mitDateien()}>b) Dateien wählen</Button>
            </div>
          </section>
          <section className="grid gap-3 rounded-xl border bg-card p-5">
            <h2 className="text-2xl font-semibold">Schritt 3: wieder mit dem ersten Konto</h2>
            <p>Zeigt, ob ankommt, was das zweite Konto geändert und angelegt hat.</p>
            <Button className="justify-self-start" disabled={arbeitet} onClick={() => void nachsehen()}>Nachsehen</Button>
          </section>
        </>
      )}
      <div role="status">
        <ul className="grid gap-1">
          {zeilen.map((z, i) => (
            <li key={i} className={z.gut ? undefined : "font-medium text-destructive"}>{z.gut ? "✓" : "✗"} {z.text}</li>
          ))}
        </ul>
      </div>
    </main>
  );
}
