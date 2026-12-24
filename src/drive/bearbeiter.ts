import { DriveFehler } from "@/drive/anmeldung";
import { angaben, freigaben, gibFrei, legeOrdnerAn, nimmFreigabe, ORDNER, suche } from "@/drive/dateien";

/**
 * Freigegeben werden nur der Stammbaum und die acht Sammeldateien mit den Fotos, nicht der ganze Ordner: Dort liegen auch
 * das Passwort des Familien-Links und die Schlüssel der Ergänzungen.
 */
const GEMEINSAM = ["stammbaum.json", ...Array.from({ length: 8 }, (_, i) => `fotos-${i + 1}.json`)];

export interface Bearbeiter {
  email: string;
  name?: string;
}

/** Kennungen in fester Reihenfolge, der Stammbaum zuerst. */
export async function gemeinsameDateien(stammbaumDatei: string): Promise<string[]> {
  const { parents, ownedByMe } = await angaben(stammbaumDatei);
  if (!ownedByMe || !parents?.[0]) throw new Error("Nur der Eigentümer kann einladen");
  const da = await suche({ ordner: parents[0] });
  return GEMEINSAM.map((name) => {
    const id = name === GEMEINSAM[0] ? stammbaumDatei : da.find((d) => d.name === name)?.id;
    if (!id) throw new Error("Die Fotos liegen noch nicht in Google Drive");
    return id;
  });
}

export async function alleBearbeiter(stammbaumDatei: string): Promise<Bearbeiter[]> {
  return (await freigaben(stammbaumDatei)).flatMap((f) =>
    f.type === "user" && f.role === "writer" && f.emailAddress ? [{ email: f.emailAddress, name: f.displayName }] : [],
  );
}

/** Zuletzt der Stammbaum: Steht jemand in der Liste, ist die Einladung vollständig. Noch einmal einladen schadet nicht. */
export async function ladeEin(stammbaumDatei: string, email: string): Promise<void> {
  for (const id of (await gemeinsameDateien(stammbaumDatei)).reverse()) await gibFrei(id, email);
}

/** Zuerst der Stammbaum, damit auch bei einem Abbruch das Wichtigste gesperrt ist. */
export async function ladeAus(stammbaumDatei: string, email: string): Promise<void> {
  for (const id of await gemeinsameDateien(stammbaumDatei)) {
    for (const f of await freigaben(id)) {
      if (f.role === "owner" || f.emailAddress?.toLowerCase() !== email.toLowerCase()) continue;
      try {
        await nimmFreigabe(id, f.id);
      } catch (e) {
        if (!(e instanceof DriveFehler && e.status === 404)) throw e;
      }
    }
  }
}

/** Welche der Dateien dieses Konto noch nicht öffnen kann. */
export async function nichtOffen(ids: string[]): Promise<string[]> {
  const offen = await Promise.all(
    ids.map((id) =>
      angaben(id).then(
        (d) => !d.trashed,
        (e: unknown) => {
          if (e instanceof DriveFehler && (e.status === 404 || e.status === 403)) return false;
          throw e;
        },
      ),
    ),
  );
  return ids.filter((_, i) => !offen[i]);
}

const EIGENER = "Stammbaum – meine Originale";

/** Hier liegen Fotos und Dokumente eines Bearbeiters in voller Größe, in seinem eigenen Google Drive. */
export async function eigenerOrdner(): Promise<string> {
  const [vorhanden] = await suche({ name: EIGENER, art: ORDNER });
  return (vorhanden ?? (await legeOrdnerAn(EIGENER))).id;
}
