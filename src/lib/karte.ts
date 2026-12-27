import L from "leaflet";
import "leaflet/dist/leaflet.css";

/** Leere Karte mit den Kacheln von OpenStreetMap. Regeln: https://operations.osmfoundation.org/policies/tiles/ */
export function erzeugeKarte(feld: HTMLElement, eigene: { karte?: L.MapOptions; kacheln?: L.TileLayerOptions } = {}): { karte: L.Map; entferne: () => void } {
  const karte = L.map(feld, { center: [47.6, 14], zoom: 7, zoomControl: false, ...eigene.karte });
  L.control.zoom({ position: "topright", zoomInTitle: "Vergrößern", zoomOutTitle: "Verkleinern" }).addTo(karte);
  karte.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>',
    ...eigene.kacheln,
  }).addTo(karte);
  const beobachter = new ResizeObserver(() => karte.invalidateSize());
  beobachter.observe(feld);
  return {
    karte,
    entferne: () => {
      beobachter.disconnect();
      karte.remove();
    },
  };
}
