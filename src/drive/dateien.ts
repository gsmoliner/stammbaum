import { rufe } from "@/drive/anmeldung";

/** Dünne Hülle um die Drive-Schnittstelle, Fassung 3. */

export interface Datei {
  id: string;
  name: string;
  mimeType?: string;
  headRevisionId?: string;
  createdTime?: string;
  trashed?: boolean;
  parents?: string[];
  appProperties?: Record<string, string>;
  ownedByMe?: boolean;
  owners?: { displayName?: string; emailAddress?: string }[];
}

const API = "https://www.googleapis.com/drive/v3/files";
const HOCHLADEN = "https://www.googleapis.com/upload/drive/v3/files";
const FELDER = "id,name,mimeType,headRevisionId,createdTime,trashed,parents,appProperties,ownedByMe,owners(displayName,emailAddress)";
export const ORDNER = "application/vnd.google-apps.folder";
export const JSON_ART = "application/json";
/** Etwas unter den 5 MB von Drive, weil Umlaute in der Übertragung zwei Bytes brauchen und Angaben dazukommen. */
const GROSS = 2_000_000;

const text = (wert: string) => `'${wert.replace(/['\\]/g, "\\$&")}'`;

/** Dateien eines Namens oder in einem Ordner, zuletzt geänderte zuerst. Ohne Papierkorb. */
export async function suche({ name, ordner, art, medium }: { name?: string; ordner?: string; art?: string; medium?: string }): Promise<Datei[]> {
  const bedingungen = [
    "trashed = false",
    name && `name = ${text(name)}`,
    ordner && `${text(ordner)} in parents`,
    medium && `appProperties has { key='medium' and value=${text(medium)} }`,
    art && `mimeType = ${text(art)}`,
  ];
  const treffer: Datei[] = [];
  let seite: string | undefined;
  do {
    const frage = new URLSearchParams({
      q: bedingungen.filter(Boolean).join(" and "),
      fields: `nextPageToken,files(${FELDER})`,
      orderBy: "modifiedTime desc",
      pageSize: "100",
      ...(seite && { pageToken: seite }),
    });
    const antwort = (await (await rufe(`${API}?${frage}`)).json()) as { files: Datei[]; nextPageToken?: string };
    treffer.push(...antwort.files);
    seite = antwort.nextPageToken;
  } while (seite);
  return treffer;
}

export async function angaben(id: string): Promise<Datei> {
  return (await rufe(`${API}/${id}?fields=${FELDER}`)).json() as Promise<Datei>;
}

export async function inhalt(id: string): Promise<string> {
  return (await rufe(`${API}/${id}?alt=media`)).text();
}

/** Unveränderte Bytes, für alles, was kein Text ist. */
export async function inhaltRoh(id: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await (await rufe(`${API}/${id}?alt=media`, {}, 180_000)).arrayBuffer());
}

export async function legeOrdnerAn(name: string, ordner?: string): Promise<Datei> {
  const antwort = await rufe(`${API}?fields=${FELDER}`, {
    method: "POST",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ name, mimeType: ORDNER, ...(ordner && { parents: [ordner] }) }),
  });
  return antwort.json() as Promise<Datei>;
}

/** Legt eine Datei an oder ersetzt mit `id` den Inhalt einer vorhandenen. */
export async function ladeHoch(
  metadaten: { name?: string; parents?: string[]; appProperties?: Record<string, string> },
  daten: string | Blob,
  art: string,
  id?: string,
): Promise<Datei> {
  if (daten instanceof Blob || daten.length > GROSS) return ladeGrosses(metadaten, new Blob([daten], { type: art }), id);
  const grenze = `grenze-${crypto.getRandomValues(new Uint32Array(4)).join("")}`;
  const koerper = [
    `--${grenze}`,
    `Content-Type: ${JSON_ART}; charset=UTF-8`,
    "",
    JSON.stringify(metadaten),
    `--${grenze}`,
    `Content-Type: ${art}; charset=UTF-8`,
    "",
    daten,
    `--${grenze}--`,
    "",
  ].join("\r\n");
  const antwort = await rufe(`${HOCHLADEN}${id ? `/${id}` : ""}?uploadType=multipart&fields=${FELDER}`, {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": `multipart/related; boundary=${grenze}` },
    body: koerper,
  });
  return antwort.json() as Promise<Datei>;
}

/** Zuerst die Angaben, dann in einer zweiten Anfrage der Inhalt; so verlangt es Drive über 5 MB. */
async function ladeGrosses(metadaten: object, daten: Blob, id?: string): Promise<Datei> {
  const beginn = await rufe(`${HOCHLADEN}${id ? `/${id}` : ""}?uploadType=resumable&fields=${FELDER}`, {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": `${JSON_ART}; charset=UTF-8`, "X-Upload-Content-Type": daten.type },
    body: JSON.stringify(metadaten),
  });
  const ziel = beginn.headers.get("Location");
  if (!ziel) throw new Error("Drive nennt keine Adresse zum Hochladen");
  // Großzügige Frist: Am Handy dauern ein paar Megabyte leicht eine Minute.
  return (await rufe(ziel, { method: "PUT", body: daten }, 300_000)).json() as Promise<Datei>;
}

/** Verschiebt in den Papierkorb von Drive; dort bleibt die Datei 30 Tage. */
export async function inDenPapierkorb(id: string): Promise<void> {
  await rufe(`${API}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ trashed: true }),
  });
}

/** Gibt eine Datei zum Bearbeiten frei. Ohne E-Mail von Google: Sie würde auf eine unlesbare Datei führen. */
export async function gibFrei(id: string, email: string): Promise<void> {
  await rufe(`${API}/${id}/permissions?fields=id&sendNotificationEmail=false`, {
    method: "POST",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ type: "user", role: "writer", emailAddress: email }),
  });
}

export interface Freigabe {
  id: string;
  type: string;
  role: string;
  emailAddress?: string;
  displayName?: string;
}

/** Wer die Datei öffnen darf; auskunftsberechtigt ist nur, wer sie auch teilen darf. */
export async function freigaben(id: string): Promise<Freigabe[]> {
  const antwort = await rufe(`${API}/${id}/permissions?pageSize=100&fields=permissions(id,type,role,emailAddress,displayName)`);
  return ((await antwort.json()) as { permissions: Freigabe[] }).permissions;
}

export async function nimmFreigabe(id: string, freigabeId: string): Promise<void> {
  await rufe(`${API}/${id}/permissions/${freigabeId}`, { method: "DELETE" });
}

/** Lesbar für alle, die die Adresse kennen. */
export async function gibOeffentlichFrei(id: string): Promise<void> {
  await rufe(`${API}/${id}/permissions?fields=id`, {
    method: "POST",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ type: "anyone", role: "reader" }),
  });
}

/** Endgültig, ohne Papierkorb. Nur für Dateien, die die App jederzeit neu erzeugen kann. */
export async function loesche(id: string): Promise<void> {
  await rufe(`${API}/${id}`, { method: "DELETE" });
}

export async function eigeneEmail(): Promise<string> {
  const antwort = await rufe("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)");
  return ((await antwort.json()) as { user: { emailAddress: string } }).user.emailAddress;
}
