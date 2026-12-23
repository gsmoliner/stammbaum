import { rufe } from "@/drive/anmeldung";

/** Dünne Hülle um die Drive-Schnittstelle, Fassung 3. */

export interface Datei {
  id: string;
  name: string;
  headRevisionId?: string;
  createdTime?: string;
  trashed?: boolean;
  parents?: string[];
  appProperties?: Record<string, string>;
}

const API = "https://www.googleapis.com/drive/v3/files";
const HOCHLADEN = "https://www.googleapis.com/upload/drive/v3/files";
const FELDER = "id,name,headRevisionId,createdTime,trashed,parents,appProperties";
export const ORDNER = "application/vnd.google-apps.folder";
export const JSON_ART = "application/json";

const text = (wert: string) => `'${wert.replace(/['\\]/g, "\\$&")}'`;

/** Dateien eines Namens oder in einem Ordner, zuletzt geänderte zuerst. Ohne Papierkorb. */
export async function suche({ name, ordner, art }: { name?: string; ordner?: string; art?: string }): Promise<Datei[]> {
  const bedingungen = [
    "trashed = false",
    name && `name = ${text(name)}`,
    ordner && `${text(ordner)} in parents`,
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
  daten: string,
  art: string,
  id?: string,
): Promise<Datei> {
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

/** Verschiebt in den Papierkorb von Drive; dort bleibt die Datei 30 Tage. */
export async function inDenPapierkorb(id: string): Promise<void> {
  await rufe(`${API}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ trashed: true }),
  });
}

/** Gibt eine Datei oder einen Ordner zum Bearbeiten frei. Google benachrichtigt die Person per E-Mail. */
export async function gibFrei(id: string, email: string): Promise<void> {
  await rufe(`${API}/${id}/permissions?fields=id`, {
    method: "POST",
    headers: { "Content-Type": JSON_ART },
    body: JSON.stringify({ type: "user", role: "writer", emailAddress: email }),
  });
}

export async function eigeneEmail(): Promise<string> {
  const antwort = await rufe("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)");
  return ((await antwort.json()) as { user: { emailAddress: string } }).user.emailAddress;
}
