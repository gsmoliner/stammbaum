import { createContext, useContext } from "react";

/** Fragt in einem Fenster nach, wenn schon etwas eingegeben ist, und tut erst danach, was gewünscht war. */
export type Fensterschutz = (dann: () => void) => void;

export const FensterschutzKontext = createContext<Fensterschutz>((dann) => dann());
export const useFensterschutz = () => useContext(FensterschutzKontext);

/** Was in den Feldern steht, ohne Suchfelder. Ein Feld mehr oder weniger ist auch ein Unterschied. */
export const feldstand = (formular: HTMLFormElement): string =>
  JSON.stringify(
    [...formular.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")]
      .filter((f) => !f.closest("[cmdk-root]"))
      .map((f) => (f instanceof HTMLInputElement && (f.type === "checkbox" || f.type === "radio") ? f.checked : f.value.trim())),
  );
