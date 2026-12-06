"use client";

import React from "react";
import { INSTRUMENTS } from "../lib/caption";
import { GenerationParams, VoiceChoice } from "../lib/types";

const VOICES: { id: VoiceChoice; label: string }[] = [
  { id: "auto", label: "Automática" },
  { id: "female", label: "Feminina" },
  { id: "male", label: "Masculina" },
];

interface Props {
  params: GenerationParams;
  onChange: (updates: Partial<GenerationParams>) => void;
  disabled?: boolean;
  /** true when a Cover is keeping so much of the original that the selection will barely count */
  arrangementTooHigh?: boolean;
}

/** Voice and instrument selectors; the choices are added to the style description. */
export const SoundPicker: React.FC<Props> = ({ params, onChange, disabled, arrangementTooHigh }) => {
  const selected = params.instruments || [];
  const voice = params.voice || "auto";
  const toggle = (en: string) =>
    onChange({ instruments: selected.includes(en) ? selected.filter((i) => i !== en) : [...selected, en] });

  return (
    <section className="space-y-4">
      {!params.isInstrumental && (
        <div className="space-y-1.5">
          <span className="label">Voz</span>
          <div className="seg">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={voice === v.id}
                disabled={disabled}
                onClick={() => onChange({ voice: v.id })}
                className={`seg-item px-2 ${voice === v.id ? "seg-item-active" : ""}`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="label">Instrumentos</span>
          {selected.length > 0 && (
            <button type="button" onClick={() => onChange({ instruments: [] })} disabled={disabled} className="btn-ghost py-0">
              Limpar
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {INSTRUMENTS.map((i) => (
            <button
              key={i.en}
              type="button"
              aria-pressed={selected.includes(i.en)}
              disabled={disabled}
              onClick={() => toggle(i.en)}
              className={`chip ${selected.includes(i.en) ? "chip-active" : ""}`}
            >
              {i.label}
            </button>
          ))}
        </div>
        <p className="hint">
          {selected.length === 0
            ? "Nada marcado: a IA escolhe os instrumentos."
            : "Pede à IA só os marcados. Não cite outros no estilo. Ela pode não obedecer 100%."}
        </p>
        {selected.length > 0 && arrangementTooHigh && (
          <p className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-200">
            Para trocar os instrumentos, baixe &ldquo;Manter arranjo original&rdquo; para 30% ou menos.
          </p>
        )}
      </div>
    </section>
  );
};
