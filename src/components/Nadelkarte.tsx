import L from "leaflet";
import { useEffect, useRef } from "react";
import { erzeugeKarte } from "@/lib/karte";

export interface Punkt {
  lat: number;
  lon: number;
}

// Eigene Zeichnung: Die Bilder von Leaflet lädt der Bundler nicht mit.
const NADEL = L.divIcon({
  className: "",
  iconSize: [36, 46],
  iconAnchor: [18, 45],
  html: '<svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 45C12 34 2 28 2 17a16 16 0 0 1 32 0c0 11-10 17-16 28z" fill="#285943" stroke="#fffdf9" stroke-width="2.5"/><circle cx="18" cy="17" r="6" fill="#fffdf9"/></svg>',
});

interface Props {
  punkt?: Punkt;
  /** Ausschnitt, solange es noch keine Nadel gibt. */
  gegend?: Punkt;
  onPunkt: (punkt: Punkt) => void;
}

/** Karte mit einer Nadel, die sich durch Antippen setzen und durch Ziehen verschieben lässt. */
export function Nadelkarte({ punkt, gegend, onPunkt }: Props) {
  const feld = useRef<HTMLDivElement>(null);
  const karte = useRef<L.Map>(undefined);
  const nadel = useRef<L.Marker>(undefined);
  const selbst = useRef<Punkt>(undefined);
  const anfang = useRef(gegend);
  const melde = useRef(onPunkt);
  useEffect(() => {
    melde.current = onPunkt;
  });

  useEffect(() => {
    const { karte: k, entferne } = erzeugeKarte(feld.current!);
    if (anfang.current) k.setView([anfang.current.lat, anfang.current.lon], 9);
    k.on("click", (e) => melde.current((selbst.current = { lat: e.latlng.lat, lon: e.latlng.lng })));
    karte.current = k;
    return () => {
      entferne();
      nadel.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (!punkt) return;
    const stelle: L.LatLngTuple = [punkt.lat, punkt.lon];
    if (nadel.current) nadel.current.setLatLng(stelle);
    else {
      const neu = L.marker(stelle, { icon: NADEL, draggable: true, keyboard: false, title: "Zum Verschieben ziehen" });
      neu.on("dragend", () => {
        const { lat, lng } = neu.getLatLng();
        melde.current((selbst.current = { lat, lon: lng }));
      });
      nadel.current = neu.addTo(karte.current!);
    }
    // Wer selbst auf die Karte getippt hat, dem soll der Ausschnitt nicht wegspringen.
    if (punkt !== selbst.current) karte.current!.setView(stelle, 12, { animate: false });
  }, [punkt]);

  return (
    <div className="isolate h-[46dvh] min-h-72 overflow-hidden rounded-xl border border-baumlinie/50 [&_.leaflet-container]:cursor-crosshair!">
      <div ref={feld} role="region" aria-label="Karte zum Setzen der Nadel" className="size-full font-sans! text-base!" />
    </div>
  );
}
