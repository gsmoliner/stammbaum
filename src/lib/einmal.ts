import { useState } from "react";

/** Merkt sich je Gerät, bis zu welchem Stand ein Hinweis schon gesehen wurde. */
export function useGesehen(schluessel: string): [string | null, (stand: string) => void] {
  const [gesehen, setzeGesehen] = useState(() => {
    try {
      return localStorage.getItem(schluessel);
    } catch {
      return null;
    }
  });
  const merke = (stand: string) => {
    setzeGesehen(stand);
    try {
      localStorage.setItem(schluessel, stand);
    } catch {
      // Dann erscheint der Hinweis eben noch einmal.
    }
  };
  return [gesehen, merke];
}
