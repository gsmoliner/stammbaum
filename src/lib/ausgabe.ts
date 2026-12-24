import { exportiereGedcom } from "@/gedcom/export";
import type { Stammbaum } from "@/model/typen";
import { version } from "../../package.json";

/** „2026-12-24“ für Dateinamen, nach der Uhr dieses Geräts. */
export function tagesstempel(jetzt = new Date()): string {
  return [jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

export function speichereDatei(inhalt: Blob, name: string) {
  const adresse = URL.createObjectURL(inhalt);
  const link = document.createElement("a");
  link.href = adresse;
  link.download = name;
  link.click();
  // Erst später freigeben: Manche Browser beginnen den Download nicht sofort.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

/** Lädt den Stammbaum als Datei herunter, die auch andere Ahnenprogramme lesen. */
export function ladeAlsDatei(baum: Stammbaum) {
  speichereDatei(new Blob([exportiereGedcom(baum, version)], { type: "text/plain;charset=utf-8" }), `stammbaum-${tagesstempel()}.ged`);
}
