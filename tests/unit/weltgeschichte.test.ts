import { expect, it } from "vitest";
import { berechneLebenslinien } from "@/model/lebenslinien";
import { damals, reihen, weltsatz, WELTGESCHICHTE } from "@/model/weltgeschichte";
import { baum } from "./muster";

const bild = berechneLebenslinien(baum, baum.personen.p_karl!, 2);
const abstimmung = WELTGESCHICHTE.find((e) => e.name === "Volksabstimmung")!;

it("Weltgeschichte: nennt nur, wer damals sicher gelebt hat, mit richtigem Alter", () => {
  const alter = Object.fromEntries(damals(bild, abstimmung).map((d) => [d.linie.person.id, d.alter]));
  // Karl: 21. 6. 1897, Maria: 4. 5. 1901, Johann: 14. 3. 1868; Friedrich kam erst 1938 zur Welt.
  expect(alter).toMatchObject({ p_karl: 23, p_maria: 19, p_johann: 52 });
  expect(alter).not.toHaveProperty("p_friedrich");
  expect(weltsatz(bild, abstimmung)).toMatch(/^10\. Oktober 1920: .* am jüngsten war Maria Muster \(19\), am ältesten Johann Muster \(52\)\.$/);
});

it("Weltgeschichte: Beschriftungen liegen in keiner Reihe übereinander", () => {
  const liste = reihen(bild);
  expect(liste.length).toBeGreaterThan(5);
  for (const a of liste) for (const b of liste) if (a !== b && a.reihe === b.reihe && a.x < b.x) expect(a.x + a.e.name.length * 8.1).toBeLessThan(b.x);
});
