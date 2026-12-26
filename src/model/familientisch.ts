import { elternVon, ereignis, familienVon, kinderVon, partnerIn } from "@/model/abfragen";
import { lebensspanne } from "@/model/lebenslinien";
import type { Person, Stammbaum } from "@/model/typen";

export interface Gast {
  person: Person;
  /** Fehlt, wenn das Geburtsjahr nicht bekannt ist. */
  alter?: number;
  /** In diesem Jahr geboren bzw. gestorben; wer gestorben ist, dessen Stuhl bleibt leer. */
  neu: boolean;
  leer: boolean;
  /** Sitzt neben Partnerin oder Partner, der nächsten Person in der Reihe. */
  paarMitNaechster: boolean;
  /** Personen mit derselben Nummer gehören zu einer Familie und sitzen nebeneinander. */
  gruppe: number;
}

export interface Tafel {
  gaeste: Gast[];
  /** Weitere, die damals gelebt haben, aber entfernter verwandt sind. */
  ohnePlatz: number;
  /** Bei so vielen ist nicht eingetragen, ob sie in diesem Jahr noch lebten. */
  ungewiss: number;
  hochzeiten: [Person, Person][];
}

interface Lebenszeit {
  person: Person;
  entfernung: number;
  von: number;
  bis: number;
  geburtsjahr?: number;
  bisOffen: boolean;
  /** Das Ende ist ein eingetragenes Sterbejahr. */
  gestorben: boolean;
}

export interface Verwandtschaftskreis {
  zeiten: Lebenszeit[];
  jahre: { von: number; bis: number };
}

/** So alt wird ohne Sterbedatum höchstens jemand, bei dem man noch „vielleicht“ sagt. */
const VIELLEICHT_BIS = 90;

/** Alle Verwandten mit der Zahl der Schritte über Eltern, Kinder und Ehen; einmal berechnet, dann für jedes Jahr gültig. */
export function berechneKreis(baum: Stammbaum, person: Person, heuer = new Date().getFullYear()): Verwandtschaftskreis {
  const weit = new Map([[person.id, 0]]);
  const offen = [person];
  for (const p of offen) {
    const familien = familienVon(baum, p);
    // Eine Ehe zählt so viel wie ein Schritt zu den Eltern, darum sitzen auch Angeheiratete am Tisch.
    for (const n of [...elternVon(baum, p), ...familien.flatMap((f) => [partnerIn(baum, f, p), ...kinderVon(baum, f)])]) {
      if (!n || weit.has(n.id)) continue;
      weit.set(n.id, weit.get(p.id)! + 1);
      offen.push(n);
    }
  }
  const zeiten = offen.flatMap((p): Lebenszeit[] => {
    const s = lebensspanne(baum, p);
    if (!s) return [];
    const geburt = ereignis(p, "geburt")?.datum;
    const geburtsjahr = geburt?.von && (geburt.art === "genau" || geburt.art === "um") ? geburt.von.j : undefined;
    const tod = (ereignis(p, "tod") ?? ereignis(p, "begraebnis"))?.datum;
    return [{ person: p, entfernung: weit.get(p.id)!, von: Math.floor(s.von), bis: s.lebt ? heuer : Math.floor(s.bis), geburtsjahr, bisOffen: !s.lebt && !tod?.von, gestorben: !s.lebt && !!tod?.von }];
  });
  return { zeiten, jahre: { von: Math.min(heuer, ...zeiten.map((z) => z.von)), bis: heuer } };
}

/** Wer in einem Jahr am Tisch sitzt: die nächsten Verwandten, die sicher gelebt haben, Familien beisammen. */
export function deckeTafel(baum: Stammbaum, { zeiten }: Verwandtschaftskreis, jahr: number, plaetze: number): Tafel {
  const da = zeiten.filter((z) => z.von <= jahr && jahr <= z.bis);
  const ungewiss = zeiten.filter((z) => z.bisOffen && jahr > z.bis && jahr - z.von <= VIELLEICHT_BIS).length;
  // `zeiten` ist schon nach Entfernung geordnet, weil die Suche Schritt für Schritt hinausgeht.
  const amTisch = new Map(da.slice(0, plaetze).map((z) => [z.person.id, z]));

  const reihe: { person: Person; paar: boolean; gruppe: number }[] = [];
  const sitzt = new Set<string>();
  let gruppe = 0;
  let groesste = 0;
  const frei = (p: Person | undefined): p is Person => !!p && amTisch.has(p.id) && !sitzt.has(p.id);
  const setze = (p: Person, paar: boolean) => {
    sitzt.add(p.id);
    reihe.push({ person: p, paar, gruppe });
  };
  const alter = (p: Person) => amTisch.get(p.id)?.von ?? Infinity;
  const verheiratet = (p: Person) =>
    familienVon(baum, p).filter((f) => {
      const [heirat, ende] = [ereignis(f, "heirat")?.datum?.von?.j, ereignis(f, "scheidung")?.datum?.von?.j];
      // Ohne Hochzeitsdatum gilt das Paar ab dem ersten Kind.
      const ab = heirat ?? Math.min(...kinderVon(baum, f).map((k) => lebensspanne(baum, k)?.von ?? Infinity));
      return ab <= jahr + 1 && (ende === undefined ? !ereignis(f, "scheidung") : ende > jahr);
    });
  const familie = (p: Person) => {
    const partner = verheiratet(p).map((f) => partnerIn(baum, f, p)).find(frei);
    setze(p, !!partner);
    if (partner) setze(partner, false);
    const kinder = [p, ...(partner ? [partner] : [])].flatMap((x) => familienVon(baum, x)).flatMap((f) => kinderVon(baum, f)).filter(frei);
    for (const k of [...new Set(kinder)].sort((a, b) => alter(a) - alter(b))) {
      if (!frei(k)) continue;
      // Wer selbst schon eine Familie hat, bekommt mit ihr eine eigene Farbe.
      if (verheiratet(k).length) {
        const eigene = gruppe;
        gruppe = ++groesste;
        familie(k);
        gruppe = eigene;
      } else familie(k);
    }
  };
  // Zuerst jene, deren Eltern nicht am Tisch sitzen: Bei ihnen beginnt eine Familie. Die Ältesten sitzen am Kopf.
  const ohneElternDa = (p: Person) => !elternVon(baum, p).some((e) => amTisch.has(e.id));
  const angeheiratet = (p: Person) => verheiratet(p).some((f) => { const q = partnerIn(baum, f, p); return !!q && amTisch.has(q.id) && !ohneElternDa(q); });
  const rang = ({ person: p }: Lebenszeit) => (ohneElternDa(p) ? (angeheiratet(p) ? 1 : 0) : 2);
  for (const z of [...amTisch.values()].sort((a, b) => rang(a) - rang(b) || a.von - b.von)) {
    if (!frei(z.person)) continue;
    familie(z.person);
    gruppe = ++groesste;
  }

  const hochzeiten = Object.values(baum.familien).flatMap((f): [Person, Person][] => {
    if (ereignis(f, "heirat")?.datum?.von?.j !== jahr) return [];
    const [a, b] = [amTisch.get(f.partner1Id ?? ""), amTisch.get(f.partner2Id ?? "")];
    return a && b ? [[a.person, b.person]] : [];
  });
  return {
    gaeste: reihe.map(({ person, paar, gruppe: g }) => {
      const z = amTisch.get(person.id)!;
      return {
        person,
        ...(z.geburtsjahr !== undefined && { alter: jahr - z.geburtsjahr }),
        neu: z.geburtsjahr === jahr,
        leer: z.gestorben && z.bis === jahr,
        paarMitNaechster: paar,
        gruppe: g,
      };
    }),
    ohnePlatz: da.length - amTisch.size,
    ungewiss,
    hochzeiten,
  };
}

/** Maße der Tafel, von oben gesehen. Am Handy steht sie hochkant, die Namen stehen dann neben den Stühlen. */
export interface Platz {
  x: number;
  y: number;
  seite: "oben" | "rechts" | "unten" | "links";
}

export interface Tischplan {
  breite: number;
  hoehe: number;
  tisch: { x: number; y: number; breite: number; hoehe: number };
  plaetze: Platz[];
  /** So breit darf ein Name neben einem Stuhl sein. */
  neben: number;
}

/** So viele Einheiten der Maße ergeben 1 rem. */
export const EINHEIT = 18;

/** Abstand der Stuhlmitte von der Tischkante. */
const STUHL = 34;

/** Verteilt die Plätze im Uhrzeigersinn, beginnend an der linken Schmalseite bzw. hochkant oben. */
export function stelleTafel(zahl: number, breite: number, hochkant: boolean): Tischplan {
  if (hochkant) {
    const [zeile, oben] = [68, 142];
    // Auf sehr schmalen Geräten wird zuerst der Platz für die Namen kleiner.
    const rand = Math.min(143, (breite - 72) / 2);
    const rechts = Math.ceil((zahl - 1) / 2);
    const links = Math.max(0, zahl - 1 - rechts);
    const laenge = Math.max(4, rechts) * zeile + 12;
    const tisch = { x: rand, y: oben, breite: breite - 2 * rand, hoehe: laenge };
    const plaetze: Platz[] = [
      { x: breite / 2, y: oben - STUHL, seite: "oben" },
      ...Array.from({ length: rechts }, (_, i): Platz => ({ x: tisch.x + tisch.breite + STUHL - 8, y: oben + 6 + zeile * (i + 0.5), seite: "rechts" })),
      ...Array.from({ length: links }, (_, i): Platz => ({ x: tisch.x - STUHL + 8, y: oben + 6 + zeile * (rechts - i - 0.5), seite: "links" })),
    ];
    return { breite, hoehe: oben + laenge + 16, tisch, plaetze: plaetze.slice(0, zahl), neben: rand - 60 };
  }
  const [rand, oben] = [186, 146];
  const innen = breite - 2 * rand;
  // An den Schmalseiten so viele, dass an den Längsseiten jeder Name Platz hat.
  const jeLang = Math.floor(innen / 104);
  const schmal = Math.min(5, Math.max(1, Math.ceil((zahl - 2 * jeLang) / 2)));
  const lang = Math.max(0, zahl - 2 * schmal);
  const [o, u] = [Math.ceil(lang / 2), Math.floor(lang / 2)];
  const hoehe = Math.max(250, schmal * 66 + 20);
  const genutzt = Math.min(innen, Math.max(420, Math.max(o, 1) * 136));
  const tisch = { x: (breite - genutzt) / 2, y: oben, breite: genutzt, hoehe };
  const entlang = (n: number, i: number, laenge: number) => (laenge * (i + 0.5)) / n;
  const linksUnten = Math.floor(schmal / 2);
  const linksOben = schmal - linksUnten;
  const kopf = (i: number): Platz => ({ x: tisch.x - STUHL, y: tisch.y + tisch.hoehe - entlang(schmal, i, tisch.hoehe), seite: "links" });
  const rechts = Math.min(schmal, Math.max(0, zahl - schmal));
  return {
    breite,
    hoehe: 2 * oben + hoehe,
    tisch,
    neben: 122,
    // Die Reihe beginnt in der Mitte der linken Schmalseite, also bei den Ältesten am Kopf der Tafel.
    plaetze: [
      ...Array.from({ length: linksOben }, (_, i) => kopf(linksUnten + i)),
      ...Array.from({ length: o }, (_, i): Platz => ({ x: tisch.x + entlang(o, i, tisch.breite), y: tisch.y - STUHL, seite: "oben" })),
      ...Array.from({ length: rechts }, (_, i): Platz => ({ x: tisch.x + tisch.breite + STUHL, y: tisch.y + entlang(rechts, i, tisch.hoehe), seite: "rechts" })),
      ...Array.from({ length: u }, (_, i): Platz => ({ x: tisch.x + tisch.breite - entlang(u, i, tisch.breite), y: tisch.y + tisch.hoehe + STUHL, seite: "unten" })),
      ...Array.from({ length: linksUnten }, (_, i) => kopf(i)),
    ].slice(0, zahl),
  };
}
