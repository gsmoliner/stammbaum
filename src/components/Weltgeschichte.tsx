import type { Ref } from "react";
import { alsKnopf } from "@/lib/taste";
import { alsJahr, BALKEN, JAHR, KOPF, lebensrahmen, xVon, yVon, type Lebensbild } from "@/model/lebenslinien";
import { breiteVon, damals, REIHE, reihen, type Weltereignis } from "@/model/weltgeschichte";

/** Hinter den Balken: Kriege und anderes, was Jahre dauerte, als Streifen, der Rest als Strich. */
export function Weltlinien({ bild, gewaehlt }: { bild: Lebensbild; gewaehlt?: Weltereignis }) {
  const { hoehe } = lebensrahmen(bild);
  return (
    <g aria-hidden="true" className="text-[#b06f24]">
      {reihen(bild).map(({ e, x, reihe }) => {
        const an = e === gewaehlt;
        return (
          <g key={e.name}>
            {e.bis && <rect x={x} y={KOPF - 8} width={(alsJahr(e.bis) - alsJahr(e.von)) * JAHR} height={hoehe - 2 * KOPF + 16} fill="currentColor" fillOpacity={an ? 0.3 : 0.15} />}
            <path d={`M${x},${-reihe * REIHE - 6}V${hoehe - KOPF + 8}`} stroke="currentColor" strokeWidth={an ? 3 : 1.5} strokeOpacity={an ? 1 : 0.7} strokeDasharray={an ? undefined : "2 5"} />
          </g>
        );
      })}
    </g>
  );
}

interface Marken {
  bild: Lebensbild;
  gewaehlt?: Weltereignis;
  onWahl: (e: Weltereignis | undefined) => void;
  /** Die Beschriftungen; wer das Bild verschiebt, schiebt sie damit an den oberen Rand nach. */
  leiste: Ref<SVGGElement>;
}

/** Vor den Balken: bei jedem, der damals lebte, das Alter, und darüber die Beschriftungen. */
export function Weltmarken({ bild, gewaehlt, onWahl, leiste }: Marken) {
  return (
    <>
      {gewaehlt && damals(bild, gewaehlt).map(({ linie: l, alter, ungefaehr }) => {
        const text = `${ungefaehr ? "ca. " : ""}${alter}`;
        const b = Math.max(28, text.length * 9 + 10);
        return (
          <g key={l.person.id} className="pointer-events-none" transform={`translate(${xVon(bild, alsJahr(gewaehlt.von))},${yVon(l.zeile)})`}>
            <rect x={-b / 2} y={-BALKEN / 2} width={b} height={BALKEN} rx={13} className="fill-[#8a4b0a] stroke-white" strokeWidth={2} />
            <text textAnchor="middle" y={5.5} className="fill-white text-[15px] font-bold">{text}</text>
          </g>
        );
      })}
      <g ref={leiste} className="print:transform-none!">
        {reihen(bild).map(({ e, x, reihe }) => {
          const an = e === gewaehlt;
          return (
            <g key={e.name} {...alsKnopf(`${e.name}, ${e.wann}`, () => onWahl(an ? undefined : e))} aria-pressed={an} className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-primary [&:focus-visible>rect]:stroke-3">
              <title>{`${e.wann}: ${e.text}`}</title>
              <rect x={x - 1} y={-(reihe + 1) * REIHE} width={breiteVon(e)} height={25} rx={5} className={an ? "fill-[#8a4b0a] stroke-white" : "fill-[#fbe9c8] stroke-[#c08a45]"} />
              <text x={x + 10} y={-(reihe + 1) * REIHE + 17.5} className={`text-[15px] font-semibold ${an ? "fill-white" : "fill-[#5d3204]"}`}>{e.name}</text>
            </g>
          );
        })}
      </g>
    </>
  );
}
