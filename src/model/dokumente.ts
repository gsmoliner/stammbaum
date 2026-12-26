import { lebtVielleicht } from "@/model/abfragen";
import { personenAuf } from "@/model/fotos";
import type { Dokument, Medium, Person, Stammbaum } from "@/model/typen";

export const DOKUMENTARTEN: Record<Dokument["art"], string> = {
  urkunde: "Urkunde",
  brief: "Brief",
  sterbebild: "Sterbebild",
  ton: "Tonaufnahme",
  anderes: "Anderes",
};

/** Mehr lädt der Browser am Handy nicht mehr zuverlässig hoch. */
export const GROESSTES = 50_000_000;
/** Der Familien-Link kommt in einem Stück aufs Handy der Gäste. */
export const GROESSTES_FUER_GAESTE = 10_000_000;

/** Darüber liegt eine Datei nicht in den Sammeldateien, denn die lädt jedes Gerät ganz. */
const GROESSTE_GESAMMELT = 2_000_000;

/** PDF und Ton über dieser Größe holt ein Gerät erst, wenn sie jemand öffnet. */
export const erstBeimOeffnen = ({ dokument }: Pick<Medium, "dokument">) => !!dokument && dokument.format !== "bild" && dokument.groesse > GROESSTE_GESAMMELT;

export const dokumentName = (m: Medium) => m.titel ?? (m.dateiname || DOKUMENTARTEN[m.dokument?.art ?? "anderes"]);

export const dokumenteVon = (baum: Stammbaum, person: Person): Medium[] =>
  (person.dokumentIds ?? []).flatMap((id) => baum.medien[id] ?? []);

/** Aufbereitete Kirchenbuch-Einträge erkennt man an der Kennung; ein Feld dafür bräuchte ein neues Datenformat. */
const LESUNG = "m_lesung_";
export const lesungsbildId = (auftragId: string) => `${LESUNG}${auftragId}`;

/** Warum Gäste ein Dokument auch mit Freigabe nicht sehen; `undefined`, wenn nichts dagegen spricht. */
export function hindernisFuerGaeste(baum: Stammbaum, medium: Medium, jahr?: number): string | undefined {
  if (medium.id.startsWith(LESUNG)) return "Ob man Bilder aus Kirchenbüchern im Internet weitergeben darf, ist noch nicht geklärt.";
  if (personenAuf(baum, medium.id).some((p) => lebtVielleicht(p, jahr))) return "Es gehört zu jemandem, der noch lebt.";
  if (medium.dokument && medium.dokument.format !== "bild" && medium.dokument!.groesse > GROESSTES_FUER_GAESTE) return "Die Datei ist für den Link zu groß.";
  return undefined;
}

/** Aus dem Inhalt, nicht aus dem Namen: Eine umbenannte Datei soll nicht als etwas anderes geöffnet werden. */
export async function formatVon(datei: File): Promise<Dokument["format"] | undefined> {
  const anfang = new TextDecoder("latin1").decode(await datei.slice(0, 1024).arrayBuffer());
  if (anfang.includes("%PDF-")) return "pdf";
  if (datei.type.startsWith("image/")) return "bild";
  if (datei.type.startsWith("audio/") || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|amr)$/i.test(datei.name)) return "ton";
  return undefined;
}
