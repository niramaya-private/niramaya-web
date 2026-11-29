/** Which of the supported languages a piece of text is written in, from its script. Latin text is English. */
const SCRIPTS: [RegExp, string][] = [
  [/[ऀ-ॿ]/, "hi"], // Devanagari: Hindi (Marathi shares it, Hindi is the default)
  [/[ഀ-ൿ]/, "ml"],
  [/[஀-௿]/, "ta"],
  [/[ఀ-౿]/, "te"],
  [/[ಀ-೿]/, "kn"],
  [/[ঀ-৿]/, "bn"],
  [/[਀-੿]/, "pa"], // Gurmukhi: Punjabi
  [/[઀-૿]/, "gu"], // Gujarati
];
export function languageOfText(text: string): string {
  for (const [re, code] of SCRIPTS) if (re.test(text)) return code;
  return "en";
}

/** The languages the assistant can be asked to answer in, as codes. */
export const REPLY_LANGUAGES = ["en", "hi", "ml", "ta", "te", "kn", "bn", "mr", "pa", "gu"] as const;
