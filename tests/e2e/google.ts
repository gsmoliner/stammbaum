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
  ownedByMe: boolean;
}

/** Nachgebautes Google: Anmeldung ohne Fenster und ein Drive im Arbeitsspeicher, das alle Geräte teilen. */
export class FalschesGoogle {
  dateien: Eintrag[] = [];
  gueltig = true;
  netz = true;
  konto = "opa@example.org";
  private nummer = 0;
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
    // Die Dateiauswahl „wählt“ sofort alles Freigegebene der gewünschten Art.
    await context.route("https://apis.google.com/js/api.js", (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: `window.gapi = { load: (t, e) => {
          const kette = (ziel) => new Proxy(ziel, { get: (o, k) => k in o ? o[k] : (w) => { o["_" + k] = w; return p(o); } });
          const p = (o) => kette(o);
          google.picker = { Feature: {}, DocsView: function () { return p({}); }, PickerBuilder: function () {
            const o = { build: () => ({ setVisible: () => fetch("https://www.googleapis.com/auswahl?ordner=" + !o._enableFeature_).then((a) => a.json())
              .then((docs) => o._setCallback({ action: "picked", docs })) }), enableFeature: () => { o._enableFeature_ = true; } };
            return p(o); } };
          e.callback(); } };`,
      }),
    );
    await context.route("https://www.googleapis.com/**", (r) => this.antworte(r));
  }

  finde(name: string | RegExp) {
    return this.dateien.filter((d) => !d.trashed && (typeof name === "string" ? d.name === name : name.test(d.name)));
  }

  aendere(id: string, inhalt: string) {
    const datei = this.dateien.find((d) => d.id === id)!;
    Object.assign(datei, { inhalt, roh: undefined, headRevisionId: `r${++this.nummer}`, geaendert: this.nummer, appProperties: {} });
  }

  private async antworte(route: Route) {
    if (!this.netz) return route.abort();
    const anfrage = route.request();
    if (anfrage.url().includes("/auswahl")) {
      const nurOrdner = anfrage.url().endsWith("true");
      return route.fulfill({
        json: this.dateien.filter((d) => /test/i.test(d.name) && d.mimeType.endsWith("folder") === nurOrdner),
      });
    }
    // Lesen ohne Anmeldung, nur mit dem Schlüssel der App.
    const oeffentlich = new URL(anfrage.url());
    if (oeffentlich.searchParams.has("key")) {
      const datei = this.dateien.find((d) => oeffentlich.pathname.endsWith(`/${d.id}`));
      return datei?.offen && !datei.trashed ? route.fulfill({ body: datei.roh }) : route.fulfill({ status: 404, body: "{}" });
    }
    if (!this.gueltig) {
      this.gueltig = true;
      return route.fulfill({ status: 401, body: "{}" });
    }
    const url = new URL(anfrage.url());
    const json = (wert: unknown) => route.fulfill({ json: wert });
    if (url.pathname.endsWith("/about")) return json({ user: { emailAddress: this.konto } });

    const freigabe = /\/files\/([^/]+)\/permissions$/.exec(url.pathname)?.[1];
    if (freigabe) {
      if ((anfrage.postDataJSON() as { type: string }).type === "anyone") this.dateien.find((d) => d.id === freigabe)!.offen = true;
      return json({ id: "p1" });
    }

    // Zweiter Schritt eines großen Uploads: nur der Inhalt.
    const ziel = this.dateien.find((d) => d.id === this.begonnen.get(url.pathname));
    if (ziel) {
      Object.assign(ziel, { inhalt: anfrage.postDataBuffer()!.toString("utf8"), roh: anfrage.postDataBuffer()!, headRevisionId: `r${++this.nummer}`, geaendert: this.nummer });
      return json(ziel);
    }

    const id = /\/files\/([^/]+)$/.exec(url.pathname)?.[1];
    const vorhanden = this.dateien.find((d) => d.id === id);
    if (id && !vorhanden) return route.fulfill({ status: 404, body: "{}" });

    if (anfrage.method() === "DELETE") {
      this.dateien = this.dateien.filter((d) => d.id !== id);
      return route.fulfill({ status: 204 });
    }
    if (anfrage.method() === "GET") {
      if (vorhanden) return url.searchParams.get("alt") === "media" ? route.fulfill({ body: vorhanden.roh ?? vorhanden.inhalt }) : json(vorhanden);
      const q = url.searchParams.get("q")!;
      const name = /name = '([^']*)'/.exec(q)?.[1];
      const ordner = /'([^']*)' in parents/.exec(q)?.[1];
      const art = /mimeType = '([^']*)'/.exec(q)?.[1];
      const medium = /key='medium' and value='([^']*)'/.exec(q)?.[1];
      const files = this.dateien
        .filter((d) => !d.trashed && (!medium || d.appProperties.medium === medium) && (!name || d.name === name) && (!ordner || d.parents.includes(ordner)) && (!art || d.mimeType === art))
        .sort((a, b) => b.geaendert - a.geaendert);
      return json({ files });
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
      ownedByMe: true,
    };
    Object.assign(datei, angaben, { geaendert: ++this.nummer });
    if (teile.length > 1) Object.assign(datei, { inhalt: teile[1], roh: undefined, headRevisionId: `r${this.nummer}` });
    if (!vorhanden) this.dateien.push(datei);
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
    return json(datei);
  }
}
