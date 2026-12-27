/**
 * Am PC steht die Leiste bei wenig Höhe über Bild und Details, dann passt sie in eine Zeile. Die Hüllen dazwischen lösen
 * sich dafür auf (`contents`).
 */
export const PC = {
  aussen: "flex h-[calc(100dvh-var(--wegleiste)-1px)] flach:grid flach:grid-cols-[minmax(0,1fr)_auto] flach:grid-rows-[auto_minmax(0,1fr)]",
  spalte: "gap-3 p-5 max-xl:gap-2 max-xl:p-4 flach:contents",
  leiste: "flach:col-span-2 flach:px-3 flach:pt-2",
  bild: "flex min-h-0 min-w-0 flex-1 flex-col gap-3 flach:gap-2 flach:px-3 flach:pt-2 flach:pb-3",
};
