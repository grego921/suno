"use client";

import React, { useState } from "react";
import { GenerationParams } from "../lib/types";
import { autoDuration } from "../lib/lyrics";
import { ChevronDown, Dices } from "lucide-react";

interface AdvancedSettingsProps {
  params: GenerationParams;
  onChange: (updates: Partial<GenerationParams>) => void;
  availableModels?: string[];
  disabled?: boolean;
  /** true when the length comes from an uploaded audio */
  lockDuration?: boolean;
  /** true when audio was sent: tempo and key are shown outside the advanced options */
  showTempo?: boolean;
}

const DURATIONS = [60, 180, 240, 300, 360];

const NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const KEY_SCALES = ["auto", ...NOTES.map((n) => `${n} Major`), ...NOTES.map((n) => `${n} Minor`)];
const keyLabel = (k: string) => (k === "auto" ? "Automático" : k.replace("Major", "maior").replace("Minor", "menor"));

const TIME_SIGNATURES = [
  { value: "auto", label: "Automático" },
  { value: "4", label: "4/4" },
  { value: "3", label: "3/4 (valsa)" },
  { value: "2", label: "2/4" },
  { value: "6", label: "6/8" },
];

const LANGUAGES = [
  { code: "pt", name: "Português" },
  { code: "en", name: "Inglês" },
  { code: "es", name: "Espanhol" },
  { code: "fr", name: "Francês" },
  { code: "de", name: "Alemão" },
  { code: "ja", name: "Japonês" },
  { code: "ko", name: "Coreano" },
  { code: "zh", name: "Chinês" },
];

const fmtDur = (s: number) => (s < 60 ? `${s}s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode; right?: React.ReactNode }> = ({
  label,
  hint,
  children,
  right,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      <span className="label">{label}</span>
      {right}
    </div>
    {children}
    {hint && <p className="hint">{hint}</p>}
  </div>
);

export const AdvancedSettings: React.FC<AdvancedSettingsProps> = ({
  params,
  onChange,
  availableModels = ["acestep-v15-turbo"],
  disabled,
  lockDuration,
  showTempo,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const stepsFill = ((params.inferenceSteps - 1) / 19) * 100;
  const autoSec = autoDuration(params.isInstrumental ? "" : params.lyrics);
  const useAuto = params.autoDuration !== false && !params.isInstrumental;

  const tempoFields = (
    <>
      <Field label="Andamento (BPM)">
        <input
          type="number"
          min={30}
          max={300}
          inputMode="numeric"
          placeholder="Automático"
          value={params.bpm || ""}
          onChange={(e) => onChange({ bpm: e.target.value ? parseInt(e.target.value) : undefined })}
          disabled={disabled}
          className="field"
        />
      </Field>

      <Field label="Tom">
        <select
          value={params.keyScale}
          onChange={(e) => onChange({ keyScale: e.target.value })}
          disabled={disabled}
          className="field"
        >
          {KEY_SCALES.map((k) => (
            <option key={k} value={k}>
              {keyLabel(k)}
            </option>
          ))}
        </select>
      </Field>
    </>
  );

  return (
    <section className="space-y-4">
      {showTempo && (
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-3">{tempoFields}</div>
          <p className="hint">Se souber, use o tom e o andamento da música enviada. Na dúvida, deixe automático.</p>
        </div>
      )}

      {/* Duração */}
      <Field
        label="Duração"
        hint={
          lockDuration
            ? "Igual à do áudio enviado."
            : useAuto
            ? `Pela letra: cerca de ${fmtDur(autoSec)}, para caber o texto todo.`
            : autoSec && params.duration < autoSec - 10
            ? `A letra precisa de cerca de ${fmtDur(autoSec)}. Com menos, a IA corta partes. Use "Pela letra".`
            : undefined
        }
      >
        <div className={`seg ${lockDuration ? "hidden" : ""}`}>
          {!params.isInstrumental && (
            <button
              type="button"
              onClick={() => onChange({ autoDuration: true })}
              disabled={disabled}
              className={`seg-item px-2 ${useAuto ? "seg-item-active" : ""}`}
            >
              Pela letra
            </button>
          )}
          {DURATIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onChange({ duration: sec, autoDuration: false })}
              disabled={disabled}
              className={`seg-item tabular-nums ${!useAuto && params.duration === sec ? "seg-item-active" : ""}`}
            >
              {fmtDur(sec)}
            </button>
          ))}
        </div>
      </Field>

      {/* Versões */}
      <Field label="Versões" hint="Quantas variações criar de uma vez. Mais versões levam mais tempo.">
        <div className="seg">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange({ batchSize: n })}
              disabled={disabled}
              className={`seg-item ${params.batchSize === n ? "seg-item-active" : ""}`}
            >
              {n}
            </button>
          ))}
        </div>
      </Field>

      {/* Avançado */}
      <div className="rounded-xl border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between px-4 py-3 text-[14px] font-medium text-zinc-300 transition hover:text-white"
        >
          Opções avançadas
          <ChevronDown className={`h-4 w-4 text-zinc-500 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="grid grid-cols-1 gap-4 border-t border-white/[0.06] p-4 sm:grid-cols-2">
            <Field label="Idioma da voz">
              <select
                value={params.vocalLanguage}
                onChange={(e) => onChange({ vocalLanguage: e.target.value })}
                disabled={disabled}
                className="field"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>

            {!showTempo && tempoFields}

            <Field label="Compasso">
              <select
                value={params.timeSignature}
                onChange={(e) => onChange({ timeSignature: e.target.value })}
                disabled={disabled}
                className="field"
              >
                {TIME_SIGNATURES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Formato do arquivo">
              <select
                value={params.audioFormat}
                onChange={(e) => onChange({ audioFormat: e.target.value })}
                disabled={disabled}
                className="field"
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV (sem perdas)</option>
                <option value="flac">FLAC (sem perdas)</option>
                <option value="opus">OPUS</option>
                <option value="aac">AAC</option>
              </select>
            </Field>

            <Field label="Modelo">
              <select
                value={params.model}
                onChange={(e) => onChange({ model: e.target.value })}
                disabled={disabled}
                className="field"
              >
                {availableModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Qualidade (passos)"
              right={<span className="text-[13px] tabular-nums text-zinc-400">{params.inferenceSteps}</span>}
              hint="8 é o ideal para o modelo turbo."
            >
              <input
                type="range"
                min={1}
                max={20}
                value={params.inferenceSteps}
                onChange={(e) => onChange({ inferenceSteps: parseInt(e.target.value) || 8 })}
                disabled={disabled}
                className="range w-full"
                style={{ ["--fill" as any]: `${stepsFill}%` }}
              />
            </Field>

            <Field
              label="Semente"
              right={
                <label className="flex cursor-pointer items-center gap-1.5 text-[13px] text-zinc-400">
                  <input
                    type="checkbox"
                    checked={params.useRandomSeed}
                    onChange={(e) => onChange({ useRandomSeed: e.target.checked })}
                    disabled={disabled}
                    className="h-3.5 w-3.5 accent-violet-400"
                  />
                  Aleatória
                </label>
              }
            >
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  value={params.useRandomSeed ? "" : params.seed}
                  onChange={(e) => onChange({ seed: parseInt(e.target.value) || 0, useRandomSeed: false })}
                  placeholder={params.useRandomSeed ? "Aleatória" : "Número"}
                  disabled={disabled || params.useRandomSeed}
                  className="field"
                />
                <button
                  type="button"
                  onClick={() => onChange({ seed: Math.floor(Math.random() * 1_000_000), useRandomSeed: false })}
                  disabled={disabled}
                  className="icon-btn h-auto w-11 border border-white/[0.08] bg-ink-850"
                  title="Sortear semente"
                >
                  <Dices className="h-4 w-4" />
                </button>
              </div>
            </Field>

            <div className="flex items-start justify-between gap-4 rounded-xl bg-white/[0.02] p-3 sm:col-span-2">
              <div>
                <p className="label">Modo &ldquo;pensar&rdquo;</p>
                <p className="hint mt-0.5">
                  A IA planeja a composição antes de gerar. Pode melhorar a coesão, mas fica mais lento.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={params.thinking}
                onClick={() => onChange({ thinking: !params.thinking })}
                disabled={disabled}
                className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${
                  params.thinking ? "bg-violet-500" : "bg-ink-600"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    params.thinking ? "left-[22px]" : "left-0.5"
                  }`}
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
