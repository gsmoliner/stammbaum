/**
 * Reicht Suchen an WikiTree weiter, läuft bei Cloudflare Pages unter /api/wikitree. Nötig, weil WikiTree Browsern
 * fremder Seiten nicht antwortet. Hier wird nichts gespeichert und nichts mitgeschrieben. Regeln:
 * https://www.wikitree.com/wiki/Help:App_Policies und https://github.com/wikitree/wikitree-api
 */
const ADRESSE = "https://api.wikitree.com/api.php";
const FELDER = "Id,Name,FirstName,RealName,LastNameAtBirth,LastNameCurrent,Gender,IsLiving,BirthDate,DeathDate,BirthLocation,DeathLocation";
const LAENGE = 80;
const GROESSTE_FRAGE = 2000;

type Objekt = Record<string, unknown>;
const objekt = (w: unknown): Objekt => (typeof w === "object" && w !== null ? (w as Objekt) : {});
const text = (w: unknown, n = LAENGE) => (typeof w === "string" ? w.trim().slice(0, n) : "");
const zahl = (w: unknown, von: number, bis: number) => (Number.isInteger(w) && (w as number) >= von && (w as number) <= bis ? (w as number) : undefined);

const antworte = (status: number, inhalt?: unknown) =>
  new Response(inhalt === undefined ? null : JSON.stringify(inhalt), {
    status,
    // Am ersten Kopf erkennt die App, dass es die Suche an dieser Adresse gibt.
    headers: { "X-WikiTree": "1", "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" },
  });

export async function onRequest({ request }: { request: Request }): Promise<Response> {
  const url = new URL(request.url);
  // POST, damit Namen in keiner Adresse stehen; und nur für die eigene Seite, nicht als offener Umweg für andere.
  if (request.method !== "POST") return antworte(405);
  if (request.headers.get("Origin") !== url.origin) return antworte(403);
  let frage: Objekt;
  try {
    const roh = await request.text();
    if (roh.length > GROESSTE_FRAGE) return antworte(413);
    frage = objekt(JSON.parse(roh));
  } catch {
    return antworte(400);
  }
  const weg = url.pathname.replace(/^\/api\/wikitree\/?/, "");
  try {
    if (weg === "suche") return await suche(frage);
    if (weg === "verwandte") return await verwandte(frage);
    return antworte(404);
  } catch (e) {
    return antworte(e instanceof Zuoft ? 429 : 502);
  }
}

class Zuoft extends Error {}

async function rufe(angaben: Record<string, string>): Promise<Objekt> {
  const antwort = await fetch(ADRESSE, {
    method: "POST",
    body: new URLSearchParams({ appId: "stammbaum-familie", fields: FELDER, ...angaben }),
    signal: AbortSignal.timeout(20_000),
  });
  if (antwort.status === 429) throw new Zuoft();
  if (!antwort.ok) throw new Error(`WikiTree antwortet mit ${antwort.status}`);
  // Bei Überlastung kommt eine HTML-Seite; daran scheitert das Lesen, und das ist richtig so.
  const [erste] = (await antwort.json()) as unknown[];
  const inhalt = objekt(erste);
  if (/limit/i.test(text(inhalt.status))) throw new Zuoft();
  return inhalt;
}

async function suche(frage: Objekt): Promise<Response> {
  const [vorname, nachname, ort] = [text(frage.vorname), text(frage.nachname), text(frage.ort)];
  const [geburt, tod] = [zahl(frage.geburt, 1000, 2100), zahl(frage.tod, 1000, 2100)];
  // Ein Jahr allein träfe Tausende.
  if (!vorname && !nachname) return antworte(400);
  const inhalt = await rufe({
    action: "searchPerson",
    ...(vorname && { FirstName: vorname }),
    ...(nachname && { LastName: nachname }),
    ...(geburt !== undefined && { BirthDate: String(geburt) }),
    ...(tod !== undefined && { DeathDate: String(tod) }),
    ...((geburt ?? tod) !== undefined && { dateSpread: String(zahl(frage.spielraum, 1, 20) ?? 5), dateInclude: "both" }),
    ...(ort && { BirthLocation: ort }),
    limit: "100",
  });
  const treffer = Array.isArray(inhalt.matches) ? inhalt.matches : [];
  return antworte(200, { treffer: treffer.flatMap((t) => profil(t) ?? []) });
}

async function verwandte(frage: Objekt): Promise<Response> {
  const id = zahl(frage.id, 1, Number.MAX_SAFE_INTEGER);
  if (!id) return antworte(400);
  const inhalt = await rufe({ action: "getRelatives", keys: String(id), getParents: "1", getSiblings: "1", getSpouses: "1", getChildren: "1" });
  const person = objekt(objekt(Array.isArray(inhalt.items) ? inhalt.items[0] : undefined).person);
  const liste = (w: unknown) => Object.values(objekt(w)).flatMap((p) => profil(p) ?? []);
  return antworte(200, { eltern: liste(person.Parents), geschwister: liste(person.Siblings), partner: liste(person.Spouses), kinder: liste(person.Children) });
}

/** Nur Verstorbene mit öffentlichem Namen; von anderen gibt die Suche nichts weiter. */
function profil(roh: unknown) {
  const p = objekt(roh);
  const name = text(p.Name);
  const id = Number(p.Id);
  if (Number(p.IsLiving) !== 0 || p.IsLiving == null || !name || !Number.isSafeInteger(id)) return undefined;
  const datum = (w: unknown) => (/^\d{4}-\d\d-\d\d$/.test(text(w)) && !text(w).startsWith("0000") ? text(w) : "");
  return {
    id,
    seite: name,
    vorname: text(p.FirstName) || text(p.RealName),
    nachname: text(p.LastNameAtBirth) || text(p.LastNameCurrent),
    spaeter: text(p.LastNameCurrent),
    geschlecht: p.Gender === "Male" ? "m" : p.Gender === "Female" ? "w" : "u",
    geburt: datum(p.BirthDate),
    tod: datum(p.DeathDate),
    geburtsort: text(p.BirthLocation, 200),
    sterbeort: text(p.DeathLocation, 200),
  };
}
