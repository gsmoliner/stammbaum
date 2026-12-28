import { elternVon, ereignis, familienVon, lebtVielleicht, partnerIn, vollerName } from "@/model/abfragen";
import { neueId, type Urheber } from "@/model/bearbeiten";
import { leseDatum, zeigeDatum } from "@/model/datum";
import { schlageHofgeschichteVor, type Vorschlag } from "@/model/hofgeschichte";
import type { Besitzer, Datum, Hof, Person, Stammbaum } from "@/model/typen";
import { vulgonamen } from "@/model/vulgo";

/** Ein Stück Hofgeschichte, wie es angezeigt wird: eingetragen, aus den Lebensdaten geschätzt oder eine Lücke. */
export interface Abschnitt {
  schluessel: string;
  person?: Person;
  name: string;
  von?: number;
  bis?: number;
  /** „1805 – um 1854“ */
  jahre: string;
  wie?: string;
  grund?: string;
  stand: "bestaetigt" | "vermutet" | "offen";
  /** Fehlt, solange der Abschnitt nur geschätzt ist. */
  eintrag?: Besitzer;
  /** Kennung der Familie; daran hängt die Farbe. */
  familie?: string;
}

export interface Hofansicht {
  name: string;
  hof?: Hof;
  lage?: string;
  abschnitte: Abschnitt[];
  /** Tragen den Vulgonamen, hatten den Hof aber nach allem, was bekannt ist, nicht. */
  weitere: Person[];
}

const WIE: Record<Vorschlag["wie"], string> = {
  anfang: "Anfang nicht bekannt",
  sohn: "an den Sohn",
  tochter: "an die Tochter",
  schwiegerkind: "an den Schwiegersohn",
  witwe: "an die Witwe",
  offen: "offen",
};
export const UEBERGABEN = ["an den Sohn", "an die Tochter", "an den Schwiegersohn", "an die Witwe", "geerbt", "geheiratet", "gekauft", "versteigert"];
/** Kürzere Lücken entstehen schon durch ungenaue Jahre. */
const LUECKE = 2;

export const hofVon = (baum: Stammbaum, name: string): Hof | undefined => Object.values(baum.hoefe ?? {}).find((h) => h.name === name);
/** Ohne Titel und Vulgonamen: Der Hof steht schon darüber. */
export const nameAmHof = (p: Person) => [p.vorname, p.nachname].filter(Boolean).join(" ") || vollerName(p);
export const hofadresse = (name: string) => `/hof/${encodeURIComponent(name)}`;

const spaetestens = (d: Datum | undefined) => (d?.bis ?? d?.von)?.j;
/** Fehlt das Geburtsjahr, gilt jemand im Zweifel als lebend; wer den Hof vor 1950 übernahm, ist es trotzdem nicht. */
const hatIhnNoch = (p: Person | undefined, von: number | undefined, jahr: number) => !!p && lebtVielleicht(p, jahr) && (von === undefined || jahr - von < 80);

export function hofansicht(baum: Stammbaum, name: string, jahr = new Date().getFullYear()): Hofansicht {
  const hof = hofVon(baum, name);
  const besitzer = hof?.besitzer ?? [];
  const weg = new Set([...besitzer.flatMap((b) => b.personId ?? []), ...(hof?.keineBesitzer ?? [])]);
  const eingetragen = besitzer.map((b): Abschnitt => {
    const person = b.personId ? baum.personen[b.personId] : undefined;
    const jahre = [b.von && zeigeDatum(b.von), b.bis && zeigeDatum(b.bis)];
    return {
      schluessel: b.id,
      person,
      name: person ? nameAmHof(person) : b.name,
      von: b.von?.von?.j,
      bis: spaetestens(b.bis),
      jahre: jahre[1] ? `${jahre[0] ?? "?"} – ${jahre[1]}` : jahre[0] ? `${hatIhnNoch(person, b.von?.von?.j, jahr) ? "seit " : "ab "}${jahre[0]}` : "Jahre nicht bekannt",
      wie: b.wie,
      grund: b.quelle && `Quelle: ${b.quelle}`,
      stand: b.vermutet ? "vermutet" : "bestaetigt",
      eintrag: b,
    };
  });
  const geschaetzt = schlageHofgeschichteVor(baum, name).flatMap((v): Abschnitt[] => {
    if (!v.person || weg.has(v.person.id)) return [];
    return [{ schluessel: `v-${v.person.id}`, person: v.person, name: nameAmHof(v.person), von: v.von, bis: v.bis, jahre: "", wie: WIE[v.wie], grund: begruende(v), stand: "vermutet" }];
  });
  const abschnitte = fuegeZusammen([...eingetragen, ...geschaetzt], jahr);
  let davor: Abschnitt | undefined;
  for (const a of abschnitte) {
    if (!a.person) continue;
    const mitDavor = davor?.person && a.person.geschlecht === "w" && familienVon(baum, a.person).some((f) => partnerIn(baum, f, a.person!)?.id === davor!.person!.id);
    // Die Witwe führt den Hof der Familie weiter, in die sie geheiratet hat.
    a.familie = mitDavor ? davor!.familie : familienstamm(baum, a.person);
    davor = a;
  }
  const amBand = new Set(abschnitte.flatMap((a) => a.person?.id ?? []));
  const weitere = Object.values(baum.personen).filter((p) => p.vulgoname === name && !amBand.has(p.id));
  return { name, hof, lage: hof?.lage ?? haeufigsteAdresse(abschnitte), abschnitte, weitere };
}

function begruende({ grund, von }: Vorschlag): string {
  if (grund === "tod") return "Geschätzt: ab dem Tod davor";
  if (grund === "heirat") return `Geschätzt: ab der Hochzeit ${von}`;
  return grund ? "Geschätzt: ab etwa 24 Jahren" : "Geschätzt nur nach dem Vulgonamen";
}

/** Reiht nach Jahren, passt Geschätztes an Eingetragenes an und zeigt Lücken. */
function fuegeZusammen(alle: Abschnitt[], jahr: number): Abschnitt[] {
  // Ohne jedes Jahr ans Ende.
  const wert = (a: Abschnitt) => a.von ?? a.bis ?? 9999;
  const reihe = alle.map((a) => ({ ...a })).sort((a, b) => wert(a) - wert(b));
  const fertig: Abschnitt[] = [];
  reihe.forEach((a, stelle) => {
    const davor = fertig.findLast((x) => x.von !== undefined);
    const danach = reihe.slice(stelle + 1).find((x) => x.von !== undefined);
    if (!a.eintrag && a.von !== undefined) {
      if (davor?.eintrag && davor.bis !== undefined && (a.von < davor.bis || a.wie !== WIE.anfang)) a.von = davor.bis;
      else if (davor?.bis !== undefined) a.von = Math.max(a.von, davor.bis);
      if (danach?.eintrag && a.bis !== undefined) a.bis = danach.von;
      if (a.bis === undefined && danach) a.bis = danach.von;
      // Dazwischen ist kein Platz mehr: Was eingetragen ist, widerlegt die Schätzung.
      if (a.bis !== undefined && a.bis <= a.von) return;
      const ungefaehr = a.grund?.includes("Tod") ? "" : "um ";
      a.jahre = a.bis === undefined ? `${hatIhnNoch(a.person, a.von, jahr) ? "seit" : "ab"} etwa ${a.von}` : `${ungefaehr}${a.von} – ${a.bis}`;
    } else if (!a.eintrag) a.jahre = a.bis === undefined ? "Jahre nicht bekannt" : `bis ${a.bis}`;
    if (davor?.bis !== undefined && a.von !== undefined && a.von - davor.bis >= LUECKE) {
      fertig.push({ schluessel: `offen-${davor.bis}`, name: "Nicht bekannt", von: davor.bis, bis: a.von, jahre: `${davor.bis} – ${a.von}`, wie: WIE.offen, stand: "offen" });
    }
    fertig.push(a);
  });
  // Offenes Ende: Wer noch lebt, hat den Hof bis heute.
  const letzter = fertig.at(-1);
  if (letzter?.von !== undefined && letzter.bis === undefined && hatIhnNoch(letzter.person, letzter.von, jahr)) letzter.bis = jahr;
  return fertig;
}

/** Älteste bekannte Person in der Linie, aus der der Nachname kommt. */
function familienstamm(baum: Stammbaum, person: Person): string {
  const gesehen = new Set<string>();
  let p = person;
  while (!gesehen.has(p.id)) {
    gesehen.add(p.id);
    const eltern = elternVon(baum, p);
    // Ist der Vater unbekannt, steht oft ein Platzhalter ohne Vornamen da; dann zählt die Mutter.
    const vor = eltern.find((e) => e.geschlecht !== "w" && e.vorname) ?? eltern.find((e) => e.geschlecht === "w");
    if (!vor) break;
    p = vor;
  }
  return p.id;
}

function haeufigsteAdresse(abschnitte: Abschnitt[]): string | undefined {
  const zahl = new Map<string, number>();
  for (const a of abschnitte) {
    for (const e of a.person?.ereignisse ?? []) {
      // Der Vulgoname steht manchmal in der Adresse; „Musterdorf 19 / 25“ meint zwei Häuser.
      const adresse = e.art === "wohnort" ? e.adresse?.split("\n")[0]!.replace(/[\s,(]*\bvlg\b.*$/i, "").trim() : undefined;
      if (adresse && !adresse.includes("/")) zahl.set(adresse, (zahl.get(adresse) ?? 0) + 1);
    }
  }
  return [...zahl].sort((a, b) => b[1] - a[1])[0]?.[0];
}

// ---------------------------------------------------------------- Verbindungen

/** Jemand kommt von einem Hof auf einen anderen. */
export interface Verbindung {
  von: string;
  nach: string;
  jahr: number;
  person: Person;
  /** „Sohn Josef kauft, 1929“ */
  text: string;
}

const VERWANDT = { m: ["", "Sohn", "Enkel"], w: ["", "Tochter", "Enkelin"], u: ["", "Kind", "Enkelkind"] } as const;

const erwachsenAb = (p: Person, von: number | undefined) => {
  const geburt = ereignis(p, "geburt")?.datum?.von?.j;
  return von !== undefined && geburt !== undefined ? Math.max(von, geburt + 24) : von;
};

/** Alle Höfe, ob als Vulgoname oder schon mit eigenen Angaben. */
export const hofnamen = (baum: Stammbaum): string[] => [
  ...new Set([...vulgonamen(Object.values(baum.personen)).map((v) => v.name), ...Object.values(baum.hoefe ?? {}).map((h) => h.name)]),
];

export function alleHoefe(baum: Stammbaum, jahr?: number): Hofansicht[] {
  return hofnamen(baum).map((n) => hofansicht(baum, n, jahr));
}

export function verbindungen(baum: Stammbaum, hoefe: Hofansicht[]): Verbindung[] {
  const daheim = new Map<string, { hof: string; stelle: number }[]>();
  hoefe.forEach((h) => h.abschnitte.forEach((a, stelle) => a.person && daheim.set(a.person.id, [...(daheim.get(a.person.id) ?? []), { hof: h.name, stelle }])));
  const gefunden = new Map<string, Verbindung>();
  for (const { name, abschnitte } of hoefe) {
    abschnitte.forEach((a, stelle) => {
      const { person } = a;
      if (!person) return;
      const paare = familienVon(baum, person).flatMap((f) => {
        const p = partnerIn(baum, f, person);
        return p ? [{ p, jahr: ereignis(f, "heirat")?.datum?.von?.j ?? erwachsenAb(p, a.von), heirat: true, um: !ereignis(f, "heirat")?.datum?.von }] : [];
      });
      for (const { p, jahr, heirat, um } of [{ p: person, jahr: a.von, heirat: false, um: a.stand === "vermutet" }, ...paare]) {
        if (jahr === undefined) continue;
        const eltern = elternVon(baum, p);
        const kreise = [[p], eltern, eltern.flatMap((e) => elternVon(baum, e))];
        const orte = kreise.map((k) => k.flatMap((x) => daheim.get(x.id) ?? []));
        // Die Witwe kam mit der Heirat, nicht erst, als sie den Hof übernahm.
        if (!heirat && familienVon(baum, p).some((f) => daheim.get(partnerIn(baum, f, p)?.id ?? "")?.some((x) => x.hof === name && x.stelle < stelle))) continue;
        // Wer schon am Hof daheim war, kommt von nirgends.
        if (orte.some((o, grad) => o.some((x) => x.hof === name && (grad > 0 || x.stelle < stelle)))) continue;
        const grad = orte.findIndex((o) => o.some((x) => x.hof !== name));
        if (grad < 0) continue;
        // Hat jedes der beiden einen Hof, reicht eine Linie.
        if (heirat && grad === 0 && p.geschlecht !== "w") continue;
        const von = orte[grad]!.find((x) => x.hof !== name)!.hof;
        const wort = heirat ? "heiratet" : /kauf/i.test(a.wie ?? "") ? "kauft" : /steiger/i.test(a.wie ?? "") ? "ersteigert" : "";
        const text = `${[VERWANDT[p.geschlecht][grad], p.vorname, wort].filter(Boolean).join(" ")}, ${um ? "um " : ""}${jahr}`;
        const schluessel = `${von}/${name}/${p.id}`;
        // Gehen beide Richtungen, etwa bei zwei Höfen in einer Hand, gilt die frühere.
        const zurueck = gefunden.get(`${name}/${von}/${p.id}`);
        if (zurueck && zurueck.jahr <= jahr) continue;
        if (zurueck) gefunden.delete(`${name}/${von}/${p.id}`);
        if (!gefunden.has(schluessel)) gefunden.set(schluessel, { von, nach: name, jahr, person: p, text });
      }
    });
  }
  return [...gefunden.values()].sort((a, b) => a.jahr - b.jahr);
}

/** Verbundene Höfe untereinander, die größte Gruppe zuerst; ohne Jahre zuletzt. */
export function ordneHoefe(hoefe: Hofansicht[], linien: Verbindung[]): Hofansicht[] {
  const beginn = (h: Hofansicht) => Math.min(...h.abschnitte.map((a) => a.von ?? Infinity));
  const nachZeit = [...hoefe].sort((a, b) => (beginn(a) === beginn(b) ? 0 : beginn(a) - beginn(b)) || a.name.localeCompare(b.name, "de"));
  const rest = new Set(nachZeit);
  const gruppen: Hofansicht[][] = [];
  for (const start of nachZeit) {
    if (!rest.has(start)) continue;
    const gruppe: Hofansicht[] = [];
    const gehe = (h: Hofansicht) => {
      if (!rest.delete(h)) return;
      gruppe.push(h);
      const nachbarn = new Set(linien.flatMap((l) => (l.von === h.name ? l.nach : l.nach === h.name ? l.von : [])));
      nachZeit.filter((x) => nachbarn.has(x.name)).forEach(gehe);
    };
    gehe(start);
    gruppen.push(gruppe);
  }
  return gruppen.sort((a, b) => Number(beginn(b[0]!) < Infinity) - Number(beginn(a[0]!) < Infinity) || b.length - a.length).flat();
}

/** Von der Übergabe her gesehen heißt es „an den Sohn“, von der Person her „von den Eltern übernommen“. */
const BEKOMMEN: Record<string, string> = {
  "an den Sohn": "von den Eltern übernommen",
  "an die Tochter": "von den Eltern übernommen",
  "an den Schwiegersohn": "von den Schwiegereltern übernommen",
  "an die Witwe": "nach dem Tod des Mannes übernommen",
};

/** Zeilen für die Personenkarte: „Hatte den Hof“ + Hof + „, 1908 – 1940, geerbt“. */
export function hofzeilen(baum: Stammbaum, personId: string, jahr?: number): { hof: string; schluessel: string; davor: string; danach: string }[] {
  // Nur Höfe, auf denen die Person stehen kann: Alle durchzurechnen, bremste jede Personenkarte.
  const { vulgoname } = baum.personen[personId] ?? {};
  const namen = hofnamen(baum).filter((n) => n === vulgoname || hofVon(baum, n)?.besitzer.some((b) => b.personId === personId));
  return namen.flatMap((hof) =>
    hofansicht(baum, hof, jahr).abschnitte.filter((a) => a.person?.id === personId).map((a) => {
      const bekannt = a.von !== undefined || a.bis !== undefined;
      const wie = a.wie && a.wie !== WIE.anfang ? (BEKOMMEN[a.wie] ?? a.wie) : undefined;
      return {
        hof,
        schluessel: a.schluessel,
        davor: `${a.jahre.startsWith("seit") ? "Hat" : "Hatte"}${a.stand === "vermutet" ? " vermutlich" : ""} den Hof`,
        danach: [bekannt && a.jahre, wie].filter(Boolean).map((t) => `, ${t as string}`).join(""),
      };
    }),
  );
}

// ---------------------------------------------------------------- Farben

/** So viele Farben bleiben auch bei Farbfehlsichtigkeit auseinander; alle übrigen Familien teilen sich eine neutrale. */
export const FAMILIENFARBEN = 3;

/** Familien mit eigener Farbe: zuerst, wer auf mehreren Höfen war oder einen Hof mit anderen teilt. */
export function farbenFuer(hoefe: Hofansicht[]): Map<string, number> {
  const rang = new Map<string, { gewicht: number; anzahl: number }>();
  for (const { abschnitte } of hoefe) {
    const familien = new Set(abschnitte.flatMap((a) => a.familie ?? []));
    for (const f of familien) {
      const r = rang.get(f) ?? { gewicht: 0, anzahl: 0 };
      rang.set(f, { gewicht: r.gewicht + familien.size, anzahl: r.anzahl + abschnitte.filter((a) => a.familie === f).length });
    }
  }
  return new Map([...rang].sort(([a, x], [b, y]) => y.gewicht - x.gewicht || y.anzahl - x.anzahl || a.localeCompare(b)).slice(0, FAMILIENFARBEN).map(([f], i) => [f, i]));
}

/** Auf der Seite eines Hofs bekommen auch seine Familien ohne eigene Farbe eine, soweit welche frei sind. */
export function farbenAmHof(alle: Map<string, number>, { abschnitte }: Hofansicht): Map<string, number> {
  const hier = [...new Set(abschnitte.flatMap((a) => a.familie ?? []))];
  const farben = new Map(hier.flatMap((f) => (alle.has(f) ? [[f, alle.get(f)!] as const] : [])));
  for (const f of hier) {
    const frei = [...Array(FAMILIENFARBEN).keys()].find((i) => ![...farben.values()].includes(i));
    if (!farben.has(f) && frei !== undefined) farben.set(f, frei);
  }
  return farben;
}

/** „Muster / Musterer“: älteste und jüngste Schreibweise. */
export function familienname(hoefe: Hofansicht[], familie: string): string {
  const eigene = hoefe.flatMap((h) => h.abschnitte).filter((a) => a.familie === familie && a.person?.nachname);
  // Witwen tragen in den Daten oft noch den Geburtsnamen.
  const maenner = eigene.filter((a) => a.person!.geschlecht !== "w");
  const namen = (maenner.length ? maenner : eigene).sort((a, b) => (a.von ?? 0) - (b.von ?? 0)).map((a) => a.person!.nachname);
  return [...new Set([namen[0], namen.at(-1)])].filter(Boolean).join(" / ") || "Ohne Nachnamen";
}

// ---------------------------------------------------------------- Ändern

const angefasst = (h: Hof, u: Urheber): Hof => ({ ...h, rev: h.rev + 1, geaendert: u.zeit, geaendertVon: u.von });

function kennung(baum: Stammbaum, name: string): string {
  // Aus dem Namen, damit zwei Geräte ohne Verbindung denselben Hof nicht doppelt anlegen.
  const id = `h_${name.toLowerCase().replace(/[^\p{L}\d]+/gu, "-")}`;
  return baum.hoefe?.[id] || baum.papierkorb.some((e) => e.art === "hof" && (e.daten as Hof).id === id) ? neueId("h") : id;
}

/** Ändert den Hof und legt ihn an, sobald zum ersten Mal etwas über ihn eingetragen wird. */
export function aendereHof(baum: Stammbaum, name: string, wandle: (hof: Hof) => Hof, u: Urheber): Stammbaum {
  const alt = hofVon(baum, name);
  const neu = wandle(alt ? angefasst(alt, u) : { id: kennung(baum, name), rev: 1, geaendert: u.zeit, geaendertVon: u.von, name, medienIds: [], besitzer: [] });
  return { ...baum, meta: { ...baum.meta, geaendert: u.zeit }, hoefe: { ...baum.hoefe, [neu.id]: neu } };
}

export type Hofangaben = Pick<Hof, "name" | "lage" | "art" | "besitz" | "notiz">;

/** Ein neuer Hofname gilt auch als Vulgoname für alle vom Hof, sonst fielen beide auseinander. */
export function speichereHof(baum: Stammbaum, name: string, angaben: Hofangaben, u: Urheber): Stammbaum {
  const mit = aendereHof(baum, name, (h) => ({ ...h, ...angaben }), u);
  if (angaben.name === name) return mit;
  const personen = Object.fromEntries(
    Object.entries(mit.personen).map(([id, p]) => [id, p.vulgoname === name ? { ...p, vulgoname: angaben.name, rev: p.rev + 1, geaendert: u.zeit, geaendertVon: u.von } : p]),
  );
  return { ...mit, personen };
}

export const speichereBesitzer = (baum: Stammbaum, name: string, besitzer: Besitzer, u: Urheber): Stammbaum =>
  aendereHof(baum, name, (h) => {
    const da = h.besitzer.some((b) => b.id === besitzer.id);
    return {
      ...h,
      besitzer: da ? h.besitzer.map((b) => (b.id === besitzer.id ? besitzer : b)) : [...h.besitzer, besitzer],
      keineBesitzer: ohne(h.keineBesitzer, besitzer.personId),
    };
  }, u);

const ohne = (ids: string[] | undefined, id: string | undefined) => {
  const rest = ids?.filter((x) => x !== id);
  return rest?.length ? rest : undefined;
};

/** Nimmt jemanden von der Liste; auch der Vorschlag kommt nicht wieder. */
export const entferneBesitzer = (baum: Stammbaum, name: string, { eintrag, person }: Abschnitt, u: Urheber): Stammbaum =>
  aendereHof(baum, name, (h) => ({
    ...h,
    besitzer: h.besitzer.filter((b) => b.id !== eintrag?.id),
    ...(person?.vulgoname === name && { keineBesitzer: [...new Set([...(h.keineBesitzer ?? []), person.id])] }),
  }), u);

/** Der Vorschlag als Eintrag, zum Bestätigen oder als Vorlage im Formular. */
export function alsEintrag(a: Abschnitt, jahr = new Date().getFullYear()): Besitzer {
  if (a.eintrag) return a.eintrag;
  const ungefaehr = a.stand === "vermutet" && !a.grund?.includes("Tod");
  const [von, bis] = [a.von !== undefined && leseDatum(`${ungefaehr ? "um " : ""}${a.von}`), a.bis !== undefined && a.bis < jahr && leseDatum(String(a.bis))];
  return {
    id: neueId("b"),
    ...(a.person && { personId: a.person.id }),
    name: a.person ? a.name : "",
    ...(von && { von }),
    ...(bis && { bis }),
    ...(a.wie && a.wie !== WIE.anfang && a.wie !== WIE.offen && { wie: a.wie }),
  };
}

export function loescheHof(baum: Stammbaum, name: string, u: Urheber): Stammbaum {
  const hof = hofVon(baum, name);
  if (!hof) return baum;
  const hoefe = { ...baum.hoefe };
  delete hoefe[hof.id];
  return { ...baum, meta: { ...baum.meta, geaendert: u.zeit }, hoefe, papierkorb: [...baum.papierkorb, { geloescht: u.zeit, von: u.von, art: "hof", daten: hof }] };
}

export function fuegeHoffotosHinzu(baum: Stammbaum, name: string, neue: { id: string; dateiname: string }[], u: Urheber): Stammbaum {
  const medien = { ...baum.medien };
  for (const { id, dateiname } of neue) medien[id] = { id, dateiname, rev: 1, geaendert: u.zeit, geaendertVon: u.von };
  return aendereHof({ ...baum, medien }, name, (h) => ({ ...h, medienIds: [...h.medienIds, ...neue.map((n) => n.id)] }), u);
}
