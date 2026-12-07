"use client";

import React, { useRef, useState } from "react";
import { Mic, Music2, Wand2, X } from "lucide-react";
import { estimateDuration, lyricStats, organizeLyrics } from "../lib/lyrics";
import { formatTime } from "../lib/cover";

interface LyricsEditorProps {
  lyrics: string;
  onChange: (value: string) => void;
  isInstrumental: boolean;
  onToggleInstrumental: (val: boolean) => void;
  disabled?: boolean;
  /** length (s) of the uploaded audio in Cover / Refazer trecho, to check the lyrics fit */
  audioSeconds?: number;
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
  audioSeconds,
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [beforeOrganize, setBeforeOrganize] = useState<string | null>(null);
  const stats = lyricStats(lyrics);
  const needed = estimateDuration(lyrics);
  const tooLong = !!audioSeconds && needed > audioSeconds * 1.25 + 15;
  const tooShort = !!audioSeconds && stats.sung > 0 && needed < audioSeconds * 0.55;

  const organize = () => {
    setBeforeOrganize(lyrics);
    onChange(organizeLyrics(lyrics));
  };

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

          {stats.sung >= 4 && stats.tags === 0 && (
            <div className="space-y-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-200">
              <p>
                A letra não tem marcações de verso e refrão. Sem elas, a IA costuma pular ou embolar partes.
              </p>
              <button type="button" onClick={organize} disabled={disabled} className="btn-ghost -ml-2 py-1 text-amber-100">
                <Wand2 className="h-4 w-4" /> Organizar letra
              </button>
            </div>
          )}
          {beforeOrganize !== null && stats.tags > 0 && (
            <p className="hint">
              Confira as marcações: o refrão é o trecho que se repete.{" "}
              <button
                type="button"
                onClick={() => {
                  onChange(beforeOrganize);
                  setBeforeOrganize(null);
                }}
                className="font-medium text-zinc-300 underline-offset-4 hover:underline"
              >
                Desfazer
              </button>
            </p>
          )}
          {tooLong && (
            <p className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-200">
              A letra parece longa para o áudio enviado (precisa de cerca de {formatTime(needed)}, o áudio tem{" "}
              {formatTime(audioSeconds!)}). A IA vai cortar partes. Deixe só o trecho cantado nesse áudio.
            </p>
          )}
          {tooShort && (
            <p className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-200">
              A letra parece curta para o áudio enviado. Sem texto para todo o tempo, a IA inventa partes. Escreva todas
              as repetições, como são cantadas no áudio.
            </p>
          )}
        </>
      )}
    </section>
  );
};
