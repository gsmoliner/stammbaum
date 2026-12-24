import type { BrowserContext, Route } from "@playwright/test";

interface Eintrag {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  trashed: boolean;
  headRevisionId?: string;
  createdTime: string;
  geaendert: number;
  appProperties: Record<string, string>;
  inhalt: string;
  /** Unveränderte Bytes großer Uploads. */
  roh?: Buffer;
  /** Für alle lesbar, die die Adresse kennen. */
  offen?: boolean;
  besitzer: string;
  /** Konten mit Schreibrecht. */
  bearbeiter: string[];
}

/** Nachgebautes Google: Anmeldung ohne Fenster und ein Drive im Arbeitsspeicher, das alle Geräte teilen. */
export class FalschesGoogle {
  dateien: Eintrag[] = [];
  /** Freigegebene Dateien, die in der Dateiauswahl gewählt wurden; nur diese sieht die App. */
  gewaehlt = new Set<string>();
  gueltig = true;
  netz = true;
  /** So viele Dateien markiert der Nutzer in der Dateiauswahl. */
  hoechstens = Infinity;
  konto: string;
  private static zaehler = 0;
  private get nummer() { return FalschesGoogle.zaehler; }
  private set nummer(n) { FalschesGoogle.zaehler = n; }

  /** `drive`: dasselbe Google, gesehen von einem anderen Konto. */
  constructor(private readonly inhaber = "opa@example.org", private readonly drive?: FalschesGoogle) {
    this.konto = inhaber;
  }

  private get alle(): Eintrag[] {
    return (this.drive ?? this).dateien;
  }

  private set alle(neu) {
    (this.drive ?? this).dateien = neu;
  }

  private eigen = (d: Eintrag) => d.besitzer === this.inhaber;
  private sichtbar = (d: Eintrag) => this.eigen(d) || (d.bearbeiter.includes(this.inhaber) && this.gewaehlt.has(d.id));
  /** Begonnene große Uploads: Kennung der Datei je Adresse. */
  private begonnen = new Map<string, string>();

  async richteEin(context: BrowserContext) {
    await context.route("https://accounts.google.com/gsi/client", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: `window.google = { accounts: { oauth2: { initTokenClient: (e) => ({ requestAccessToken: () =>
          setTimeout(() => e.callback({ access_token: "t" + Date.now(), expires_in: 3600, scope: e.scope }), 0) }) } } };`,
      }),
    );
    // Die Dateiauswahl „wählt“ sofort alles Verlangte, was für dieses Konto freigegeben ist.
    await context.route("https://apis.google.com/js/api.js", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: `window.gapi = { load: (t, e) => {
          const kette = (ziel) => new Proxy(ziel, { get: (o, k) => k in o ? o[k] : (w) => { o["_" + k] = w; return p(o); } });
          const p = (o) => kette(o);
          google.picker = { Feature: {}, DocsView: function () { return p({}); }, PickerBuilder: function () {
            const o = { build: () => ({ setVisible: () => fetch("https://www.googleapis.com/auswahl?ids=" + o._addView._setFileIds).then((a) => a.json())
              .then((docs) => o._setCallback({ action: "picked", docs })) }) };
            return p(o); } };
          e.callback(); } };`,
      }),
    );
    await context.route("https://www.googleapis.com/**", (r) => this.antworte(r));
  }

  finde(name: string | RegExp) {
    return this.alle.filter((d) => this.eigen(d) && !d.trashed && (typeof name === "string" ? d.name === name : name.test(d.name)));
  }

  aendere(id: string, inhalt: string) {
    const datei = this.alle.find((d) => d.id === id)!;
    Object.assign(datei, { inhalt, roh: undefined, headRevisionId: `r${++this.nummer}`, geaendert: this.nummer, appProperties: {} });
  }

  private async antworte(route: Route) {
    if (!this.netz) return route.abort();
    const anfrage = route.request();
    if (anfrage.url().includes("/auswahl")) {
      const ids = new URL(anfrage.url()).searchParams.get("ids")!.split(",");
      const docs = this.alle.filter((d) => ids.includes(d.id) && d.bearbeiter.includes(this.inhaber)).slice(0, this.hoechstens);
      docs.forEach((d) => this.gewaehlt.add(d.id));
      return route.fulfill({ json: docs });
    }
    // Lesen ohne Anmeldung, nur mit dem Schlüssel der App.
    const oeffentlich = new URL(anfrage.url());
    if (oeffentlich.searchParams.has("key")) {
      const datei = this.alle.find((d) => oeffentlich.pathname.endsWith(`/${d.id}`));
      return datei?.offen && !datei.trashed ? route.fulfill({ body: datei.roh }) : route.fulfill({ status: 404, body: "{}" });
    }
    if (!this.gueltig) {
      this.gueltig = true;
      return route.fulfill({ status: 401, body: "{}" });
    }
    const url = new URL(anfrage.url());
    const json = (wert: unknown) => route.fulfill({ json: wert });
    // Wie bei Google: Den Ordner sieht nur, wer ihn öffnen darf.
    const zeige = (d: Eintrag) => ({ ...d, roh: undefined, ownedByMe: this.eigen(d), owners: [{ displayName: d.besitzer.split("@")[0], emailAddress: d.besitzer }], ...(!this.eigen(d) && { parents: undefined }) });
    if (url.pathname.endsWith("/about")) return json({ user: { emailAddress: this.konto } });

    const freigabe = /\/files\/([^/]+)\/permissions$/.exec(url.pathname)?.[1];
    if (freigabe) {
      const datei = this.alle.find((d) => d.id === freigabe && this.eigen(d))!;
      if (anfrage.method() === "GET") {
        return json({ permissions: [{ id: datei.besitzer, type: "user", role: "owner", emailAddress: datei.besitzer }, ...datei.bearbeiter.map((b) => ({ id: b, type: "user", role: "writer", emailAddress: b }))] });
      }
      const wen = anfrage.postDataJSON() as { type: string; emailAddress?: string };
      if (wen.type === "anyone") datei.offen = true;
      else datei.bearbeiter = [...new Set([...datei.bearbeiter, wen.emailAddress!])];
      return json({ id: "p1" });
    }
    const ausladen = /\/files\/([^/]+)\/permissions\/([^/]+)$/.exec(url.pathname);
    if (ausladen) {
      const datei = this.alle.find((d) => d.id === ausladen[1])!;
      datei.bearbeiter = datei.bearbeiter.filter((b) => b !== decodeURIComponent(ausladen[2]!));
      return route.fulfill({ status: 204 });
    }

    // Zweiter Schritt eines großen Uploads: nur der Inhalt.
    const ziel = this.alle.find((d) => d.id === this.begonnen.get(url.pathname));
    if (ziel) {
      Object.assign(ziel, { inhalt: anfrage.postDataBuffer()!.toString("utf8"), roh: anfrage.postDataBuffer()!, headRevisionId: `r${++this.nummer}`, geaendert: this.nummer });
      return json(zeige(ziel));
    }

    const id = /\/files\/([^/]+)$/.exec(url.pathname)?.[1];
    const vorhanden = this.alle.find((d) => d.id === id && this.sichtbar(d));
    if (id && !vorhanden) return route.fulfill({ status: 404, body: "{}" });

    if (anfrage.method() === "DELETE") {
      this.alle = this.alle.filter((d) => d.id !== id);
      return route.fulfill({ status: 204 });
    }
    if (anfrage.method() === "GET") {
      if (vorhanden) return url.searchParams.get("alt") === "media" ? route.fulfill({ body: vorhanden.roh ?? vorhanden.inhalt }) : json(zeige(vorhanden));
      const q = url.searchParams.get("q")!;
      const name = /name = '([^']*)'/.exec(q)?.[1];
      const ordner = /'([^']*)' in parents/.exec(q)?.[1];
      const art = /mimeType = '([^']*)'/.exec(q)?.[1];
      const medium = /key='medium' and value='([^']*)'/.exec(q)?.[1];
      const files = this.alle
        .filter((d) => this.sichtbar(d) && !d.trashed && (!medium || d.appProperties.medium === medium) && (!name || d.name === name) && (!ordner || d.parents.includes(ordner)) && (!art || d.mimeType === art))
        .sort((a, b) => b.geaendert - a.geaendert);
      return json({ files: files.map(zeige) });
    }

    // Schreiben: entweder nur Angaben (JSON) oder Angaben und Inhalt (multipart).
    const koerper = anfrage.postData()!;
    const grenze = /boundary=(.+)$/.exec(anfrage.headers()["content-type"] ?? "")?.[1];
    const teile = grenze ? koerper.split(`--${grenze}`).slice(1, 3).map((t) => t.split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, "")) : [koerper];
    const angaben = JSON.parse(teile[0]!) as Partial<Eintrag>;
    const datei: Eintrag = vorhanden ?? {
      id: `d${++this.nummer}`,
      name: "",
      mimeType: "application/json",
      parents: ["wurzel"],
      trashed: false,
      createdTime: new Date().toISOString(),
      geaendert: 0,
      appProperties: {},
      inhalt: "",
      besitzer: this.inhaber,
      bearbeiter: [],
    };
    Object.assign(datei, angaben, { geaendert: ++this.nummer });
    if (teile.length > 1) Object.assign(datei, { inhalt: teile[1], roh: undefined, headRevisionId: `r${this.nummer}` });
    if (!vorhanden) this.alle.push(datei);
    if (url.searchParams.get("uploadType") === "resumable") {
      const adresse = `/upload/begonnen/${this.nummer}`;
      this.begonnen.set(adresse, datei.id);
      return route.fulfill({
        headers: {
          Location: `https://www.googleapis.com${adresse}`,
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Expose-Headers": "Location",
        },
      });
    }
    return json(zeige(datei));
  }
}
