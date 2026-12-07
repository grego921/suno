import { GenerationParams } from "./types";

const isTag = (l: string) => /^\s*\[[^\]]*\]\s*$/.test(l);
const norm = (l: string) =>
  l
    .toLowerCase()
    .normalize("NFD") // splits accents from letters; the next line drops them with the punctuation
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function lyricStats(lyrics: string) {
  const lines = lyrics.split("\n");
  const sung = lines.filter((l) => l.trim() && !isTag(l)).length;
  const tags = lines.filter(isTag).length;
  const blocks = lyrics.split(/\n\s*\n/).filter((b) => b.trim()).length;
  return { sung, tags, sections: Math.max(tags, blocks) };
}

/** Longest song the T4 accepts with the language model on (8 min). */
export const MAX_DURATION = 480;
/** "Pela letra" never asks for less than this: the user's songs are 3-4 min or more. */
export const MIN_AUTO_DURATION = 180;

/**
 * Rough length (seconds) needed to sing the whole lyrics at a calm pace: about 5.5 s per
 * sung line, a pause per section, plus intro and ending. A song shorter than this gets cut.
 */
export function estimateDuration(lyrics: string): number {
  const { sung, sections } = lyricStats(lyrics);
  if (!sung) return 0;
  const s = 20 + sung * 5.5 + sections * 5;
  return Math.min(MAX_DURATION, Math.max(30, Math.round(s / 5) * 5));
}

/** Length used by "Pela letra": the estimate, but at least 3 minutes. */
export function autoDuration(lyrics: string): number {
  const est = estimateDuration(lyrics);
  return est ? Math.max(MIN_AUTO_DURATION, est) : 0;
}

/** Duration actually requested: from the lyrics when "Pela letra" is on, otherwise the chosen one. */
export function effectiveDuration(p: GenerationParams): number {
  if (p.autoDuration !== false && !p.isInstrumental) {
    const est = autoDuration(p.lyrics);
    if (est) return est;
  }
  return p.duration;
}

/**
 * Adds [Verse]/[Chorus] marks to lyrics that have none. The longest group of lines that
 * repeats becomes the chorus; the other lines become verses of up to 4 lines.
 */
export function organizeLyrics(lyrics: string): string {
  const lines = lyrics
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !isTag(l));
  if (lines.length < 4) return lyrics;
  const keys = lines.map(norm);

  // the group of 2..8 lines that repeats and covers the most lines (ties: more repetitions)
  let best: { len: number; starts: number[] } | null = null;
  const score = (b: { len: number; starts: number[] }) => b.len * b.starts.length;
  for (let len = 2; len <= Math.min(8, Math.floor(lines.length / 2)); len++) {
    const seen = new Map<string, number[]>();
    for (let i = 0; i + len <= lines.length; i++) {
      const k = keys.slice(i, i + len).join("|");
      const list = seen.get(k) || [];
      if (!list.length || i >= list[list.length - 1] + len) list.push(i);
      seen.set(k, list);
    }
    for (const starts of seen.values()) {
      const cand = { len, starts };
      if (starts.length < 2 || !best) {
        if (starts.length >= 2) best = cand;
        continue;
      }
      if (score(cand) > score(best) || (score(cand) === score(best) && starts.length > best.starts.length)) best = cand;
    }
  }

  const chorusAt = new Set(best?.starts || []);
  const chorusFirst = best ? keys[best.starts[0]] : null;
  const out: string[] = [];
  let verse: string[] = [];
  const flush = () => {
    for (let i = 0; i < verse.length; i += 4) {
      // avoid a lonely last line: merge it into the previous verse
      const chunk = verse.length - (i + 4) === 1 ? verse.slice(i) : verse.slice(i, i + 4);
      out.push("[Verse]", ...chunk, "");
      if (chunk.length > 4) break;
    }
    verse = [];
  };
  for (let i = 0; i < lines.length; ) {
    if (best && chorusAt.has(i)) {
      flush();
      out.push("[Chorus]", ...lines.slice(i, i + best.len), "");
      i += best.len;
    } else {
      // a line that opens the chorus usually opens a new part too
      if (verse.length && keys[i] === chorusFirst) flush();
      verse.push(lines[i]);
      i++;
    }
  }
  flush();
  return out.join("\n").trim() + "\n";
}
