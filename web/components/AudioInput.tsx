"use client";

import React, { useEffect, useRef, useState } from "react";
import { AudioMode, SourceAudio } from "../lib/types";
import { formatTime } from "../lib/cover";
import { DEFAULT_ARRANGEMENT } from "../lib/api";
import { FileAudio, Loader2, Upload, X } from "lucide-react";

export interface PickedAudio {
  file: File;
  source: SourceAudio;
}

const MAX_MB = 50;
const MAX_SECONDS = 600;

const MODES: { id: AudioMode; label: string; help: string }[] = [
  {
    id: "cover",
    label: "Cover",
    help: "Mantém melodia e ritmo e refaz a música no estilo que você descrever. Escreva a letra se tiver voz.",
  },
  {
    id: "reference",
    label: "Referência",
    help: "Cria uma música NOVA, só inspirada no som deste áudio. Não mantém a melodia nem o arranjo.",
  },
  {
    id: "repaint",
    label: "Refazer trecho",
    help: "Refaz só o trecho escolhido e mantém o resto. Escreva o estilo e a letra da música.",
  },
];

export function validateSource(s: SourceAudio): string | null {
  if (s.mode !== "repaint") return null;
  if (!(s.start >= 0 && s.end > s.start)) return "No trecho a refazer, o fim precisa ser maior que o início.";
  if (s.end > Math.ceil(s.duration)) return `O fim do trecho passa da duração do áudio (${formatTime(s.duration)}).`;
  return null;
}

/** An audio ready to have one stretch redone (the first 20 s are preselected). */
export function repaintAudio(file: File, duration: number): PickedAudio {
  return {
    file,
    source: {
      id: `src-${Date.now()}`,
      name: file.name,
      duration,
      mode: "repaint",
      strength: 1,
      arrangement: DEFAULT_ARRANGEMENT,
      start: 0,
      end: Math.floor(Math.min(duration, 20)),
    },
  };
}

export function readDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const finish = (fn: () => void) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      fn();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("timeout"))), 10000);
    a.preload = "metadata";
    a.onloadedmetadata = () => finish(() => (isFinite(a.duration) ? resolve(a.duration) : reject(new Error("duration"))));
    a.onerror = () => finish(() => reject(new Error("decode")));
    a.src = url;
  });
}

interface Props {
  value: PickedAudio | null;
  onChange: (v: PickedAudio | null) => void;
  onError: (msg: string) => void;
  disabled?: boolean;
}

const Slider: React.FC<{
  label: string;
  hint: string;
  min: number;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}> = ({ label, hint, min, value, disabled, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between">
      <span className="label">{label}</span>
      <span className="text-[13px] tabular-nums text-zinc-400">{Math.round(value * 100)}%</span>
    </div>
    <input
      type="range"
      min={min}
      max={1}
      step={0.05}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="range w-full"
      style={{ ["--fill" as any]: `${((value - min) / (1 - min)) * 100}%` }}
      aria-label={label}
    />
    <p className="hint">{hint}</p>
  </div>
);

export const AudioInput: React.FC<Props> = ({ value, onChange, onError, disabled }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!value) return setPreview(null);
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value?.file]);

  const pick = async (file?: File) => {
    if (!file || disabled) return;
    if (!file.type.startsWith("audio/") && !/\.(mp3|wav|flac|ogg|m4a|aac|opus)$/i.test(file.name)) {
      return onError("Envie um arquivo de áudio (MP3, WAV, FLAC, OGG ou M4A).");
    }
    if (file.size > MAX_MB * 1024 * 1024) return onError(`O áudio precisa ter no máximo ${MAX_MB} MB.`);
    setReading(true);
    try {
      const duration = await readDuration(file);
      if (duration > MAX_SECONDS) return onError("O áudio precisa ter no máximo 10 minutos.");
      onChange({
        file,
        source: {
          id: `src-${Date.now()}`,
          name: file.name,
          duration,
          mode: value?.source.mode || "cover",
          strength: value?.source.strength ?? 1,
          arrangement: value?.source.arrangement ?? DEFAULT_ARRANGEMENT,
          start: 0,
          end: Math.floor(Math.min(duration, 20)),
        },
      });
    } catch {
      onError("Não consegui ler este áudio. Tente MP3 ou WAV.");
    } finally {
      setReading(false);
    }
  };

  const patch = (p: Partial<SourceAudio>) => value && onChange({ ...value, source: { ...value.source, ...p } });
  const s = value?.source;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="label">Seu áudio</span>
        <span className="hint">opcional</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus"
        className="hidden"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {!value || !s ? (
        <button
          type="button"
          disabled={disabled || reading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-5 text-left transition disabled:opacity-50 ${
            dragging ? "border-violet-400/70 bg-violet-500/10" : "border-white/10 hover:border-white/25 hover:bg-white/[0.02]"
          }`}
        >
          {reading ? (
            <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
          ) : (
            <Upload className="h-5 w-5 text-zinc-400" />
          )}
          <span>
            <span className="block text-[14px] font-medium text-zinc-200">Enviar uma música</span>
            <span className="hint block">MP3, WAV, FLAC, OGG ou M4A · até {MAX_MB} MB</span>
          </span>
        </button>
      ) : (
        <div className="space-y-3 rounded-xl border border-white/[0.08] bg-ink-850 p-3">
          <div className="flex items-center gap-3">
            <FileAudio className="h-5 w-5 shrink-0 text-violet-300" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium text-zinc-100">{s.name}</p>
              <p className="hint tabular-nums">{formatTime(s.duration)}</p>
            </div>
            <button type="button" onClick={() => onChange(null)} disabled={disabled} className="icon-btn" aria-label="Remover áudio">
              <X className="h-4 w-4" />
            </button>
          </div>
          {preview && <audio controls src={preview} className="h-9 w-full" />}

          <div className="seg">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() => patch({ mode: m.id })}
                className={`seg-item px-2 ${s.mode === m.id ? "seg-item-active" : ""}`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="hint">{MODES.find((m) => m.id === s.mode)?.help}</p>

          {s.mode === "cover" && (
            <div className="space-y-3">
              <Slider
                label="Seguir melodia e ritmo"
                min={0.1}
                value={s.strength}
                disabled={disabled}
                onChange={(strength) => patch({ strength })}
                hint="Deixe alto. Abaixo de 90% a música pode se afastar ou ter cortes."
              />
              <Slider
                label="Manter arranjo original"
                min={0}
                value={s.arrangement ?? DEFAULT_ARRANGEMENT}
                disabled={disabled}
                onChange={(arrangement) => patch({ arrangement })}
                hint="Mais baixo troca os instrumentos pelo estilo que você descrever. Mais alto copia o original."
              />
            </div>
          )}

          {s.mode === "repaint" && (
            <div className="grid grid-cols-2 gap-3">
              {(["start", "end"] as const).map((k) => (
                <label key={k} className="space-y-1.5">
                  <span className="label">{k === "start" ? "Início (segundos)" : "Fim (segundos)"}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={Math.ceil(s.duration)}
                    value={Number.isNaN(s[k]) ? "" : s[k]}
                    disabled={disabled}
                    onChange={(e) => patch({ [k]: parseFloat(e.target.value) })}
                    className="field"
                  />
                </label>
              ))}
            </div>
          )}
          <p className="hint">Use áudios seus ou que você tenha permissão para usar.</p>
        </div>
      )}
    </section>
  );
};
