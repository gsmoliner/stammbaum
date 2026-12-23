import { exportiereGedcom } from "@/gedcom/export";
import type { Stammbaum } from "@/model/typen";
import { version } from "../../package.json";

/** Lädt den Stammbaum als Datei herunter, die auch andere Ahnenprogramme lesen. */
export function ladeAlsDatei(baum: Stammbaum) {
  const jetzt = new Date();
  const tag = [jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const adresse = URL.createObjectURL(new Blob([exportiereGedcom(baum, version)], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = adresse;
  link.download = `stammbaum-${tag}.ged`;
  link.click();
  // Erst später freigeben: Manche Browser beginnen den Download nicht sofort.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}
