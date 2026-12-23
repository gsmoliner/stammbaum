import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const sprecher = typeof window === "undefined" ? undefined : window.speechSynthesis;

/** Deutsche Stimme dieses Geräts. Stimmen aus dem Netz schieden aus: Sie schickten die Lebensgeschichte an fremde Server. */
function deutscheStimme(): SpeechSynthesisVoice | undefined {
  const stimmen = (sprecher?.getVoices() ?? []).filter((s) => s.localService && /^de\b/i.test(s.lang));
  return stimmen.find((s) => /AT$/i.test(s.lang)) ?? stimmen.find((s) => s.default) ?? stimmen[0];
}

const beobachte = (ruf: () => void) => {
  sprecher?.addEventListener("voiceschanged", ruf);
  return () => sprecher?.removeEventListener("voiceschanged", ruf);
};

const ABKUERZUNGEN: [RegExp, string][] = [
  [/\bgeb\./g, "geboren"],
  [/\bgest\./g, "gestorben"],
  [/\bverh\./g, "verheiratet"],
  [/\bvlg\./g, "vulgo"],
  [/\bca\./g, "circa"],
  [/\bNr\./g, "Nummer"],
];

/** Kurze Stücke: Manche Browser brechen lange Texte nach einigen Sekunden ab. */
export function inStuecke(text: string): string[] {
  const klar = ABKUERZUNGEN.reduce((t, [kurz, lang]) => t.replace(kurz, lang), text);
  return klar
    .split(/\n+|(?<=[^\d\s]{3}[.!?])\s+/)
    .flatMap((satz) => satz.match(/.{1,200}(?=\s|$)|\S+/g) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);
}

/** `undefined`, wenn dieses Gerät keine eigene deutsche Stimme hat. */
export function useVorlesen(text: string): { laeuft: boolean; schalte: () => void } | undefined {
  const stimme = useSyncExternalStore(beobachte, deutscheStimme);
  const [laeuft, setzeLaeuft] = useState(false);
  // Beim Verlassen der Seite oder Wechsel der Person verstummen.
  useEffect(() => () => sprecher?.cancel(), [text]);
  const schalte = useCallback(() => {
    sprecher!.cancel();
    if (laeuft) return setzeLaeuft(false);
    const stuecke = inStuecke(text);
    stuecke.forEach((stueck, i) => {
      const ansage = new SpeechSynthesisUtterance(stueck);
      ansage.voice = stimme!;
      ansage.lang = stimme!.lang;
      ansage.rate = 0.95;
      if (i === stuecke.length - 1) ansage.onend = () => setzeLaeuft(false);
      ansage.onerror = () => setzeLaeuft(false);
      sprecher!.speak(ansage);
    });
    setzeLaeuft(stuecke.length > 0);
  }, [laeuft, stimme, text]);
  return stimme && { laeuft, schalte };
}
