import { calculateTree } from "family-chart";
import { elternVon, familienVon, kinderVon, paarart, partnerIn, partnerIds, type Paarart } from "@/model/abfragen";
import { fehlendeEltern } from "@/model/bearbeiten";
import type { Familie, Geschlecht, Stammbaum } from "@/model/typen";

export const KASTEN = { breite: 196, hoehe: 124, abstandX: 252, abstandY: 200 };

export interface Kasten {
  schluessel: string;
  x: number;
  y: number;
  personId: string;
  /** Leeres Feld zum Ergänzen eines Elternteils von `personId`. */
  fehlt?: "vater" | "mutter";
  /** Es gibt Angehörige, die in diesem Ausschnitt nicht zu sehen sind. */
  mehr: boolean;
}

export interface Linie {
  schluessel: string;
  pfad: string;
  art: Paarart | "kind" | "offen";
  /** Stelle für das Zeichen des Paares, in der Lücke neben einem der beiden. */
  zeichen?: { x: number; y: number; familieId: string };
}

export interface Baumbild {
  kaesten: Kasten[];
  linien: Linie[];
  rahmen: { x: number; y: number; breite: number; hoehe: number };
  /** Lage der Person, um die herum gezeichnet wird. */
  mitte: { x: number; y: number };
}

interface Optionen {
  mitPartnern: boolean;
  /** Ohne die leeren Felder zum Hinzufügen von Eltern. */
  nurLesen?: boolean;
  vorfahren?: number;
  nachkommen?: number;
}

type Knoten = ReturnType<typeof calculateTree>["data"][number];

/**
 * family-chart berechnet nur die Positionen; Kästchen und Linien zeichnet die App selbst.
 * So bleiben Schriftgröße, Tastaturbedienung und Farben in unserer Hand.
 */
export function berechneBaum(
  baum: Stammbaum,
  mitteId: string,
  { mitPartnern, nurLesen, vorfahren = 3, nachkommen = 3 }: Optionen,
): Baumbild {
  const daten = Object.values(baum.personen).map((p) => {
    const familien = familienVon(baum, p);
    return {
      id: p.id,
      data: { gender: zuBuchstabe(p.geschlecht) },
      rels: {
        parents: elternVon(baum, p).map((e) => e.id),
        spouses: mitPartnern ? familien.flatMap((f) => partnerIn(baum, f, p)?.id ?? []) : [],
        children: familien.flatMap((f) => kinderVon(baum, f).map((k) => k.id)),
      },
    };
  });

  const nachId = new Map(daten.map((d) => [d.id, d]));
  const platzhalter = new Map<string, { personId: string; fehlt: "vater" | "mutter" }>();
  const mitte = baum.personen[mitteId];
  if (!mitte) throw new Error("Person fehlt");
  // Leere Felder nur nahe der Mitte, sonst wird das Bild unruhig.
  for (const person of nurLesen ? [] : [mitte, ...elternVon(baum, mitte)]) {
    for (const fehlt of fehlendeEltern(baum, person)) {
      const id = `offen_${person.id}_${fehlt}`;
      platzhalter.set(id, { personId: person.id, fehlt });
      const eltern = nachId.get(person.id)!.rels.parents;
      if (fehlt === "vater") eltern.unshift(id);
      else eltern.push(id);
      daten.push({
        id,
        data: { gender: fehlt === "vater" ? "M" : "F" },
        rels: { parents: [], spouses: [], children: [person.id] },
      });
    }
  }

  const knoten = calculateTree(daten, {
    main_id: mitteId,
    node_separation: KASTEN.abstandX,
    level_separation: KASTEN.abstandY,
    single_parent_empty_card: false,
    ancestry_depth: vorfahren,
    progeny_depth: nachkommen,
  }).data;

  for (const k of knoten) if (k.spouses?.length === 2) stelleInDieMitte(k);

  // Dieselbe Person kann mehrfach vorkommen (Ahnenschwund), daher Reihenfolge in den Schlüssel.
  const schluessel = new Map(knoten.map((k, i) => [k, `${k.data.id}_${i}`]));
  const sichtbar = new Set(knoten.map((k) => k.data.id));
  const kaesten = knoten.map((k): Kasten => {
    const offen = platzhalter.get(k.data.id);
    const d = nachId.get(k.data.id);
    const partner = d ? familienVon(baum, baum.personen[d.id]!).map((f) => partnerIn(baum, f, baum.personen[d.id]!)?.id) : [];
    const verwandte = d ? [...d.rels.parents, ...d.rels.children, ...(mitPartnern ? partner : [])] : [];
    return {
      schluessel: schluessel.get(k)!,
      x: k.x,
      y: k.y,
      personId: offen?.personId ?? k.data.id,
      ...(offen && { fehlt: offen.fehlt }),
      mehr: verwandte.some((id) => id !== undefined && !sichtbar.has(id)),
    };
  });

  const links = Math.min(...kaesten.map((k) => k.x)) - KASTEN.breite / 2;
  const rechts = Math.max(...kaesten.map((k) => k.x)) + KASTEN.breite / 2;
  const oben = Math.min(...kaesten.map((k) => k.y)) - KASTEN.hoehe / 2;
  const unten = Math.max(...kaesten.map((k) => k.y)) + KASTEN.hoehe / 2;
  const { x, y } = kaesten.find((k) => k.personId === mitteId && !k.fehlt)!;
  return {
    kaesten,
    mitte: { x, y },
    linien: zeichneLinien(baum, !!nurLesen, knoten, (k) => schluessel.get(k)!, (id) => platzhalter.has(id)),
    rahmen: { x: links, y: oben, breite: rechts - links, hoehe: unten - oben },
  };
}

function zuBuchstabe(g: Geschlecht): "M" | "F" {
  return g === "w" ? "F" : "M";
}

/**
 * family-chart reiht zwei Partner nebeneinander auf dieselbe Seite; die zweite Paarlinie liefe dann hinter dem
 * ersten Partner durch. Mit der Person in der Mitte steht jeder Partner direkt daneben.
 */
function stelleInDieMitte(k: Knoten) {
  const erster = k.spouses![0]!;
  [k.x, erster.x] = [erster.x, k.x];
}

function zeichneLinien(
  baum: Stammbaum,
  gast: boolean,
  knoten: Knoten[],
  schluessel: (k: Knoten) => string,
  istOffen: (id: string) => boolean,
): Linie[] {
  const linien: Linie[] = [];
  const paarlinie = (a: Knoten, b: Knoten) => {
    const familie = familieVon(baum, a.data.id, b.data.id);
    const art = istOffen(a.data.id) || istOffen(b.data.id) ? "offen" : familie ? paarart(baum, familie, gast) : "paar";
    linien.push({
      schluessel: `paar_${schluessel(a)}_${schluessel(b)}`,
      pfad: `M${a.x},${a.y}H${b.x}`,
      art,
      ...(familie && art !== "offen" && art !== "paar" && {
        zeichen: { x: b.x + (Math.sign(a.x - b.x) * KASTEN.abstandX) / 2, y: b.y, familieId: familie.id },
      }),
    });
  };
  const kindlinie = (kind: Knoten, x: number, y: number, versatz: number, offen: boolean) => {
    const knick = kind.y - KASTEN.abstandY / 2 + versatz;
    linien.push({
      schluessel: `kind_${schluessel(kind)}_${x}`,
      pfad: `M${x},${y}V${knick}H${kind.x}V${kind.y}`,
      art: offen ? "offen" : "kind",
    });
  };

  for (const k of knoten) {
    k.spouses?.forEach((s) => paarlinie(k, s));
    if (k.is_ancestry && k.coparent && k.x < k.coparent.x) paarlinie(k, k.coparent);
    if (k.parents?.length) {
      const [a, b = a] = k.parents as [Knoten, Knoten?];
      kindlinie(k, (a.x + b.x) / 2, a.y, 0, istOffen(a.data.id) && istOffen(b.data.id));
    }
    for (const kind of k.children ?? []) {
      const nr = k.spouses?.findIndex((s) => kind.data.rels.parents.includes(s.data.id)) ?? -1;
      const partner = k.spouses?.[nr];
      // Kinder verschiedener Partner auf verschiedener Höhe, damit sich ihre Linien nicht überdecken.
      kindlinie(kind, partner ? (k.x + partner.x) / 2 : k.x, k.y, nr > 0 ? 12 * nr : 0, false);
    }
  }
  return linien;
}

/** Stehen zwei mehrfach zusammen im Bestand, gilt die Familie, die mehr über sie sagt. */
function familieVon(baum: Stammbaum, a: string, b: string): Familie | undefined {
  const gemeinsame = Object.values(baum.familien).filter((f) => {
    const ids = partnerIds(f);
    return ids.includes(a) && ids.includes(b);
  });
  return (["getrennt", "ehe"] as const).map((art) => gemeinsame.find((f) => paarart(baum, f) === art)).find(Boolean) ?? gemeinsame[0];
}
