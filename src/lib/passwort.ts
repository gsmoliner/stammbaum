/** Kurze, leicht vorzulesende Wörter ohne Umlaute; doppelte Bedeutungen sind egal. */
const WOERTER = (
  "Abend Acker Adler Ahorn Ampel Anker Apfel Arena Atlas Bach Balkon Banane Bank Baum Berg Besen Biene Birke Birne Blatt " +
  "Blume Boot Brief Brot Brunnen Burg Butter Dach Dampf Decke Donau Dorf Drache Eiche Eimer Eis Elster Engel Ente Erbse " +
  "Esel Eule Fahne Falke Farbe Feder Feld Fels Fenster Feuer Fichte Fisch Flasche Fluss Forelle Frosch Fuchs Gabel Garten " +
  "Geige Gipfel Glas Glocke Gold Gras Hafen Hafer Hammer Hase Haus Heft Herbst Herz Hirsch Hof Holz Honig Hut Igel Insel " +
  "Jacke Kaffee Kamel Kamin Kanne Karte Kasten Katze Kegel Keller Kerze Kette Kirsche Klavier Klee Knopf Koffer Komet Korb " +
  "Kran Kreis Krone Kuchen Kugel Lampe Laub Leiter Lerche Linde Luchs Mantel Markt Maus Meer Melone Milch Mond Moos Motor " +
  "Mund Nadel Nebel Nest Nudel Ofen Orgel Palme Papier Perle Pfeffer Pferd Pilz Pinsel Platz Quelle Rabe Regen Reis Ring " +
  "Rose Rucksack Salz Sand Schaf Schiff Schnee Schuh Segel Seife Sommer Sonne Spiegel Stein Stern Stiefel Storch Strand " +
  "Tafel Tanne Tasche Tasse Teller Tiger Tisch Topf Traube Treppe Tulpe Turm Uhr Ufer Vogel Wagen Wald Wal Wasser Weide " +
  "Weizen Welle Wiese Wind Winter Wolke Wolle Zange Zaun Zebra Zelt Ziege Zimt Zitrone Zucker Zug Zweig Zwiebel"
).split(" ");

/** Vier Wörter und eine Zahl, zum Beispiel „Apfel-Turm-Wiese-Biene-47“. */
export function passwortVorschlag(): string {
  const wuerfle = (n: number) => {
    // Verwerfen statt Restrechnung, sonst kämen die ersten Wörter öfter.
    const grenze = Math.floor(2 ** 32 / n) * n;
    for (;;) {
      const [zahl] = crypto.getRandomValues(new Uint32Array(1));
      if (zahl! < grenze) return zahl! % n;
    }
  };
  return [...Array.from({ length: 4 }, () => WOERTER[wuerfle(WOERTER.length)]), 10 + wuerfle(90)].join("-");
}
