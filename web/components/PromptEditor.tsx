"use client";

import React from "react";
import { Dices, Loader2, Wand2 } from "lucide-react";
import { MAX_CAPTION } from "../lib/caption";

interface PromptEditorProps {
  prompt: string;
  onChange: (value: string) => void;
  onInspireMe: () => void;
  onEnhancePrompt: () => void;
  isInspiring: boolean;
  isEnhancing: boolean;
  disabled?: boolean;
  /** characters already taken by the voice and instrument selections */
  reserved?: number;
}

// Mantidos em inglês: o modelo entende melhor os estilos em inglês.
const PRESET_TAGS = [
  "Pop",
  "Lo-fi Hip Hop",
  "Synthwave",
  "Rock",
  "EDM",
  "Trap",
  "Funk",
  "Sertanejo",
  "R&B Soul",
  "Jazz",
  "Cinematic",
  "Acoustic",
  "Ambient",
  "Metal",
];


export const PromptEditor: React.FC<PromptEditorProps> = ({
  prompt,
  onChange,
  onInspireMe,
  onEnhancePrompt,
  isInspiring,
  isEnhancing,
  disabled,
  reserved = 0,
}) => {
  const max = MAX_CAPTION - reserved;
  const has = (tag: string) => prompt.toLowerCase().includes(tag.toLowerCase());

  const toggleTag = (tag: string) => {
    if (has(tag)) {
      const parts = prompt
        .split(",")
        .map((p) => p.trim())
        .filter((p) => p && p.toLowerCase() !== tag.toLowerCase());
      onChange(parts.join(", "));
      return;
    }
    onChange(prompt.trim() ? `${prompt.trim().replace(/,$/, "")}, ${tag}` : tag);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="prompt" className="label">
          Estilo da música
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onInspireMe}
            disabled={disabled || isInspiring}
            className="btn-ghost"
            title="Gera uma ideia aleatória de estilo e letra"
          >
            {isInspiring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Dices className="h-4 w-4" />}
            Inspirar
          </button>
          <button
            type="button"
            onClick={onEnhancePrompt}
            disabled={disabled || isEnhancing || !prompt.trim()}
            className="btn-ghost"
            title="A IA reescreve sua descrição com mais detalhes"
          >
            {isEnhancing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Melhorar
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.08] bg-ink-850 transition focus-within:border-violet-400/60 focus-within:ring-4 focus-within:ring-violet-500/10">
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => onChange(e.target.value.slice(0, max))}
          placeholder="Ex.: pop eletrônico animado, voz feminina, sintetizadores brilhantes, refrão marcante"
          rows={3}
          disabled={disabled}
          className="block w-full resize-none bg-transparent px-3.5 pt-3 text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-50"
        />
        <div className="flex justify-end px-3.5 pb-2 text-[12px] tabular-nums text-zinc-600">
          <span className={prompt.length > max ? "text-amber-300" : ""}>
            {prompt.length + reserved}/{MAX_CAPTION}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_TAGS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => toggleTag(tag)}
            disabled={disabled}
            className={`chip ${has(tag) ? "chip-active" : ""}`}
          >
            {tag}
          </button>
        ))}
      </div>
    </section>
  );
};
