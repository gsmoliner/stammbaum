/**
 * Am PC steht die Leiste über Bild und Details, dann passt sie samt Beschriftung in eine Zeile. Die Hüllen dazwischen lösen
 * sich dafür auf (`contents`).
 */
export const PC = {
  aussen: "flex h-[calc(100dvh-var(--wegleiste)-1px)] not-print:grid not-print:grid-cols-[minmax(0,1fr)_auto] not-print:grid-rows-[auto_minmax(0,1fr)]",
  spalte: "not-print:contents",
  leiste: "not-print:col-span-2 not-print:px-5 not-print:pt-5 max-xl:px-4 max-xl:pt-4 flach:px-3 flach:pt-2",
  bild: "flex min-h-0 min-w-0 flex-1 flex-col gap-3 not-print:px-5 not-print:pt-3 not-print:pb-5 max-xl:px-4 max-xl:pb-4 flach:gap-2 flach:px-3 flach:pt-2 flach:pb-3",
};
