import { GOOGLE } from "@/config";
import { holeZugang } from "@/drive/anmeldung";
import { Abgemeldet } from "@/speicher/ablage";

/** Google Picker, nur die hier benutzten Teile. */
interface Ansicht {
  setFileIds(ids: string): Ansicht;
}
interface Bauer {
  setAppId(nummer: string): Bauer;
  setDeveloperKey(schluessel: string): Bauer;
  setOAuthToken(token: string): Bauer;
  setLocale(sprache: string): Bauer;
  setTitle(titel: string): Bauer;
  addView(ansicht: Ansicht): Bauer;
  enableFeature(merkmal: string): Bauer;
  setCallback(ruf: (antwort: { action: string }) => void): Bauer;
  build(): { setVisible(an: boolean): void };
}
interface Picker {
  PickerBuilder: new () => Bauer;
  DocsView: new () => Ansicht;
  Feature: { MULTISELECT_ENABLED: string };
}
interface Gapi {
  load(teil: string, einstellungen: { callback: () => void; onerror: () => void }): void;
}

let bibliothek: Promise<Picker> | undefined;

function ladePicker(): Promise<Picker> {
  bibliothek ??= new Promise<Picker>((ja, nein) => {
    const fehler = () => nein(new Error("Dateiauswahl nicht erreichbar"));
    const skript = document.createElement("script");
    skript.src = "https://apis.google.com/js/api.js";
    skript.onload = () => {
      const { gapi } = window as unknown as { gapi: Gapi };
      gapi.load("picker", {
        callback: () => ja((window as unknown as { google: { picker: Picker } }).google.picker),
        onerror: fehler,
      });
    };
    skript.onerror = fehler;
    document.head.append(skript);
  });
  bibliothek.catch(() => (bibliothek = undefined));
  return bibliothek;
}

/** Zeigt in der Dateiauswahl von Google genau diese Dateien. Erst was dort gewählt wird, darf die App öffnen. */
export async function waehleDateien(ids: string[], titel: string): Promise<void> {
  const token = await holeZugang();
  if (!token) throw new Abgemeldet("Nicht angemeldet");
  const picker = await ladePicker();
  return new Promise((ja) => {
    new picker.PickerBuilder()
      // Ohne Projektnummer bekäme die App keinen Zugriff auf das Gewählte.
      .setAppId(GOOGLE.projektnummer)
      .setDeveloperKey(GOOGLE.apiSchluessel)
      .setOAuthToken(token)
      .setLocale("de")
      .setTitle(titel)
      .addView(new picker.DocsView().setFileIds(ids.join(",")))
      .enableFeature(picker.Feature.MULTISELECT_ENABLED)
      .setCallback(({ action }) => {
        if (action === "picked" || action === "cancel") ja();
      })
      .build()
      .setVisible(true);
  });
}
