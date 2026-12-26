import type { KeyboardEvent } from "react";

/** Macht eine Form in einem SVG zum Knopf, auch für die Tastatur. */
export const alsKnopf = (name: string, tue: () => void) => ({
  role: "button",
  tabIndex: 0,
  "aria-label": name,
  onClick: tue,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    tue();
  },
});
