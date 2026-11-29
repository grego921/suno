import type { CSSProperties } from "react";

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Generates a unique gradient "album cover" from any string. */
export function coverStyle(seed: string): CSSProperties {
  const h = hashString(seed || "x");
  const a = h % 360;
  const b = (a + 40 + ((h >>> 8) % 80)) % 360;
  const c = (a + 160 + ((h >>> 16) % 80)) % 360;
  const x1 = 15 + (h % 55);
  const y1 = 15 + ((h >>> 4) % 55);
  const x2 = 85 - ((h >>> 6) % 50);
  const y2 = 85 - ((h >>> 10) % 50);
  return {
    background: [
      `radial-gradient(circle at ${x1}% ${y1}%, hsl(${b} 90% 66% / 0.95), transparent 55%)`,
      `radial-gradient(circle at ${x2}% ${y2}%, hsl(${c} 85% 58% / 0.85), transparent 60%)`,
      `linear-gradient(135deg, hsl(${a} 70% 32%), hsl(${b} 55% 14%))`,
    ].join(", "),
  };
}

/** Short title derived from the prompt (first few words). */
export function trackTitle(prompt: string): string {
  const clean = (prompt || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Sem título";
  const first = clean.split(/[,.;\n]/)[0].trim() || clean;
  const words = first.split(" ").slice(0, 4).join(" ");
  const t = words.length > 34 ? words.slice(0, 34).trim() + "…" : words;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** File name for downloads, e.g. "Pop eletronico animado.mp3". */
export function fileNameFor(prompt: string, url: string): string {
  const ext = (url.match(/\.(mp3|wav|flac|opus|aac|ogg)(?:$|[?&%])/i)?.[1] || "mp3").toLowerCase();
  const base = trackTitle(prompt).replace(/…/g, "").replace(/[\\/:*?"<>|]+/g, "").trim() || "musica";
  return `${base}.${ext}`;
}

export function formatTime(sec: number): string {
  if (!isFinite(sec) || isNaN(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}
