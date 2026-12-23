import { GOOGLE } from "@/config";
import { zugang } from "@/drive/anmeldung";
import { ORDNER } from "@/drive/dateien";
import { Abgemeldet } from "@/speicher/ablage";

/** Google Picker, nur die hier benutzten Teile. */
interface Ansicht {
  setIncludeFolders(an: boolean): Ansicht;
  setSelectFolderEnabled(an: boolean): Ansicht;
  setOwnedByMe(an: boolean): Ansicht;
  setMimeTypes(arten: string): Ansicht;
}
interface Bauer {
  setAppId(nummer: string): Bauer;
  setDeveloperKey(schluessel: string): Bauer;
  setOAuthToken(token: string): Bauer;
  setLocale(sprache: string): Bauer;
  setTitle(titel: string): Bauer;
  addView(ansicht: Ansicht): Bauer;
  enableFeature(merkmal: string): Bauer;
  setCallback(ruf: (antwort: { action: string; docs?: { id: string; name: string }[] }) => void): Bauer;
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

/** Öffnet die Dateiauswahl von Google für Dateien, die andere freigegeben haben. Leer bei Abbruch. */
export async function waehleFreigegebenes(was: "ordner" | "dateien", titel: string): Promise<{ id: string; name: string }[]> {
  const token = zugang();
  if (!token) throw new Abgemeldet("Nicht angemeldet");
  const picker = await ladePicker();
  const ansicht = new picker.DocsView().setIncludeFolders(true).setOwnedByMe(false);
  if (was === "ordner") ansicht.setSelectFolderEnabled(true).setMimeTypes(ORDNER);
  return new Promise((ja) => {
    const bauer = new picker.PickerBuilder()
      // Ohne Projektnummer bekäme die App keinen Zugriff auf das Gewählte.
      .setAppId(GOOGLE.projektnummer)
      .setDeveloperKey(GOOGLE.apiSchluessel)
      .setOAuthToken(token)
      .setLocale("de")
      .setTitle(titel)
      .addView(ansicht)
      .setCallback(({ action, docs }) => {
        if (action === "picked") ja((docs ?? []).map(({ id, name }) => ({ id, name })));
        else if (action === "cancel") ja([]);
      });
    if (was === "dateien") bauer.enableFeature(picker.Feature.MULTISELECT_ENABLED);
    bauer.build().setVisible(true);
  });
}
