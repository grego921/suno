import { GenerationParams } from "./types";

/** ACE-Step's limit for the style description. */
export const MAX_CAPTION = 512;

/** Labels in Portuguese; the model understands the English names better. */
export const INSTRUMENTS = [
  { label: "Violão", en: "acoustic guitar" },
  { label: "Guitarra", en: "electric guitar" },
  { label: "Baixo", en: "bass guitar" },
  { label: "Teclado", en: "keyboard synthesizer" },
  { label: "Piano", en: "piano" },
  { label: "Violino", en: "violin" },
  { label: "Sax", en: "saxophone" },
  { label: "Sanfona", en: "accordion" },
  { label: "Bateria", en: "drums" },
];

/** The text added to the user's style by the voice and instrument selectors. */
export function captionExtras(p: Pick<GenerationParams, "voice" | "instruments" | "isInstrumental">): string {
  const parts: string[] = [];
  if (!p.isInstrumental && p.voice === "female") parts.push("female lead vocal");
  if (!p.isInstrumental && p.voice === "male") parts.push("male lead vocal");
  const names = INSTRUMENTS.filter((i) => p.instruments?.includes(i.en)).map((i) => i.en);
  if (names.length) parts.push(`instrumentation: only ${names.join(", ")}`);
  return parts.join(", ");
}

/** Style description sent to the server. The user's text is shortened first, so the selections are never cut. */
export function buildCaption(p: GenerationParams): string {
  const extras = captionExtras(p);
  if (!extras) return p.prompt.trim().slice(0, MAX_CAPTION);
  const base = p.prompt
    .trim()
    .slice(0, MAX_CAPTION - extras.length - 2)
    .replace(/[\s,]+$/, "");
  return base ? `${base}, ${extras}` : extras;
}
