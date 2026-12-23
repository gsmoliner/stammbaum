import qrcode from "qrcode-generator";
import { useMemo } from "react";

const RAND = 4;

/** QR-Code als scharfe Zeichnung, damit er auch groß gedruckt lesbar bleibt. */
export function QrBild({ text, className }: { text: string; className?: string }) {
  const { pfad, seite } = useMemo(() => {
    // Mittlere Fehlerkorrektur: verträgt einen Knick im Papier.
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + RAND} ${y + RAND}h1v1h-1z`;
    return { pfad: d, seite: n + 2 * RAND };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${seite} ${seite}`} role="img" aria-label="QR-Code mit dem Link" shapeRendering="crispEdges" className={className}>
      <rect width={seite} height={seite} fill="#fff" />
      <path d={pfad} fill="#000" />
    </svg>
  );
}
