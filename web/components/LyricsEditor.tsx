"use client";

import React, { useRef } from "react";
import { Mic, Music2, X } from "lucide-react";

interface LyricsEditorProps {
  lyrics: string;
  onChange: (value: string) => void;
  isInstrumental: boolean;
  onToggleInstrumental: (val: boolean) => void;
  disabled?: boolean;
}

const STRUCTURE_TAGS = [
  { tag: "[Intro]", label: "Intro" },
  { tag: "[Verse]", label: "Verso" },
  { tag: "[Pre-Chorus]", label: "Pré-refrão" },
  { tag: "[Chorus]", label: "Refrão" },
  { tag: "[Bridge]", label: "Ponte" },
  { tag: "[Outro]", label: "Final" },
];

export const LyricsEditor: React.FC<LyricsEditorProps> = ({
  lyrics,
  onChange,
  isInstrumental,
  onToggleInstrumental,
  disabled,
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  const insertTag = (tag: string) => {
    const el = ref.current;
    if (!el) {
      onChange(lyrics ? `${lyrics.trimEnd()}\n\n${tag}\n` : `${tag}\n`);
      return;
    }
    const start = el.selectionStart ?? lyrics.length;
    const before = lyrics.slice(0, start);
    const after = lyrics.slice(start);
    const prefix = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const insert = `${prefix}${tag}\n`;
    onChange(before + insert + after);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + insert.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const lines = lyrics.split("\n").filter((l) => l.trim() && !l.trim().startsWith("[")).length;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="label">Letra</span>
        <div className="seg">
          <button
            type="button"
            onClick={() => onToggleInstrumental(false)}
            className={`seg-item ${!isInstrumental ? "seg-item-active" : ""}`}
          >
            <Mic className="h-3.5 w-3.5" /> Com voz
          </button>
          <button
            type="button"
            onClick={() => onToggleInstrumental(true)}
            className={`seg-item ${isInstrumental ? "seg-item-active" : ""}`}
          >
            <Music2 className="h-3.5 w-3.5" /> Instrumental
          </button>
        </div>
      </div>

      {isInstrumental ? (
        <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center">
          <Music2 className="mx-auto h-5 w-5 text-zinc-500" />
          <p className="mt-2 text-[14px] text-zinc-300">Sem vocais</p>
          <p className="hint mt-0.5">A música será criada só com instrumentos, a partir do estilo.</p>
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-white/[0.08] bg-ink-850 transition focus-within:border-violet-400/60 focus-within:ring-4 focus-within:ring-violet-500/10">
            <textarea
              ref={ref}
              value={lyrics}
              onChange={(e) => onChange(e.target.value)}
              placeholder={"[Verse]\nEscreva sua letra aqui…\n\n[Chorus]\nO refrão que gruda na cabeça"}
              rows={7}
              disabled={disabled}
              className="block min-h-[160px] w-full resize-y bg-transparent px-3.5 pt-3 text-[15px] leading-7 text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-50"
            />
            <div className="flex items-center justify-between px-3.5 pb-2 text-[12px] text-zinc-600">
              <span className="tabular-nums">{lines} {lines === 1 ? "linha" : "linhas"}</span>
              {lyrics && (
                <button
                  type="button"
                  onClick={() => onChange("")}
                  className="inline-flex items-center gap-1 text-zinc-500 transition hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" /> Limpar
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="hint mr-1">Inserir:</span>
            {STRUCTURE_TAGS.map((t) => (
              <button
                key={t.tag}
                type="button"
                onClick={() => insertTag(t.tag)}
                disabled={disabled}
                className="chip px-2.5 py-1 text-[12px]"
              >
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
};
