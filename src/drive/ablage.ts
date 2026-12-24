import { DriveFehler } from "@/drive/anmeldung";
import { angaben, inhalt, JSON_ART, ladeHoch, legeOrdnerAn, ORDNER, suche, type Datei } from "@/drive/dateien";
import { hebeAuf } from "@/drive/sicherung";
import { Konflikt, pruefeStammbaum, Unerreichbar, Unlesbar, type Ablage, type Geladen } from "@/speicher/ablage";
import type { Stammbaum } from "@/model/typen";

const DATEI = "stammbaum.json";

/**
 * Stammbaum in Google Drive. Als Version dient `headRevisionId`: Sie ändert sich nur mit dem Inhalt, während
 * `version` auch bei Freigaben oder Umbenennen steigt und dann grundlos nachgefragt würde.
 */
export class DriveAblage implements Ablage {
  /** Kennung des letzten eigenen Schreibversuchs, siehe `speichere`. */
  private versuch = "";

  /** Inhalt in einem älteren Aufbau; wird aufgehoben, bevor ihn die erste Änderung ersetzt. */
  private alterAufbau: string | undefined;

  constructor(public dateiId?: string) {}

  async lade(): Promise<Geladen | undefined> {
    const datei = await this.finde();
    if (!datei) return undefined;
    // Version vor dem Inhalt: Ändert sich dazwischen etwas, fällt es beim nächsten Speichern auf.
    const roh = await inhalt(datei.id);
    let daten: unknown;
    try {
      daten = JSON.parse(roh);
    } catch {
      throw new Unlesbar("Die Datei in Google Drive ist beschädigt");
    }
    const baum = pruefeStammbaum(daten);
    this.alterAufbau = (daten as { schemaVersion: number }).schemaVersion === baum.schemaVersion ? undefined : roh;
    return { baum, version: datei.headRevisionId! };
  }

  async speichere(baum: Stammbaum, version: string | undefined): Promise<string> {
    const datei = await this.finde();
    // Kam beim letzten Hochladen nur die Antwort nicht an, stammt die fremde Fassung in Wahrheit von hier.
    const eigene = !!this.versuch && datei?.appProperties?.versuch === this.versuch;
    if (datei && datei.headRevisionId !== version && !eigene) throw new Konflikt("In Drive wurde inzwischen gespeichert");

    if (datei?.parents && datei.ownedByMe && this.alterAufbau) {
      // Bearbeiter dürfen im Ordner des Eigentümers nichts anlegen; der Versionsverlauf von Drive bleibt auch dann.
      await hebeAuf(datei.parents[0]!, this.alterAufbau).catch((e) => {
        if (!(e instanceof DriveFehler)) throw e;
      });
      this.alterAufbau = undefined;
    }

    this.versuch = [...crypto.getRandomValues(new Uint32Array(2))].map((n) => n.toString(36)).join("");
    const daten = JSON.stringify(baum);
    const appProperties = { versuch: this.versuch };
    const neu = datei
      ? await ladeHoch({ appProperties }, daten, JSON_ART, datei.id)
      : await ladeHoch({ name: DATEI, parents: [await stammordner()], appProperties }, daten, JSON_ART);
    this.dateiId = neu.id;
    return neu.headRevisionId!;
  }

  /** Ordner, in dem die Datei liegt; nur beim Eigentümer, denn nur er kann darin etwas anlegen. */
  async ordner(): Promise<string | undefined> {
    const datei = await this.finde();
    return datei?.ownedByMe ? datei.parents?.[0] : undefined;
  }

  private async finde(): Promise<Datei | undefined> {
    if (this.dateiId) {
      try {
        const datei = await angaben(this.dateiId);
        if (!datei.trashed) return datei;
      } catch (e) {
        if (!(e instanceof DriveFehler && e.status === 404)) throw e;
      }
      throw new Unerreichbar("Die Datei ist gelöscht oder nicht mehr freigegeben");
    }
    const [datei] = await suche({ name: DATEI });
    this.dateiId = datei?.id;
    return datei;
  }
}

async function stammordner(): Promise<string> {
  const [vorhanden] = await suche({ name: "Stammbaum", art: ORDNER });
  return (vorhanden ?? (await legeOrdnerAn("Stammbaum"))).id;
}
