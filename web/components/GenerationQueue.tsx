"use client";

import React, { useEffect, useState } from "react";
import { GenerationTask } from "../lib/types";
import { coverStyle, formatTime, trackTitle } from "../lib/cover";
import { AlertCircle, Check, Copy, RotateCcw, WifiOff, X } from "lucide-react";

interface GenerationQueueProps {
  tasks: GenerationTask[];
  onDismissTask: (id: string) => void;
  onRetryTask: (task: GenerationTask) => void;
  connectionLost: boolean;
}

/** Translates the server's stage text into something friendly. */
function stageLabel(task: GenerationTask): string {
  const s = (task.stage || "").toLowerCase();
  if (s.includes("cot") || s.includes("phase 1") || s.includes("lm")) return "Planejando a composição…";
  if (s.includes("generating music") || s.includes("dit") || s.includes("diffusion")) return "Gerando o áudio…";
  if (s.includes("decod") || s.includes("sav")) return "Finalizando…";
  if (task.status === "queued" && (task.queuePosition || 0) > 1) return `Na fila (posição ${task.queuePosition})…`;
  return "Criando sua música…";
}

/** Shows songs that are still being created (and recent failures). */
export const GenerationQueue: React.FC<GenerationQueueProps> = ({
  tasks,
  onDismissTask,
  onRetryTask,
  connectionLost,
}) => {
  const visible = tasks.filter((t) => t.status !== "succeeded");
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      {visible.map((task) => (
        <PendingRow
          key={task.id}
          task={task}
          connectionLost={connectionLost}
          onDismiss={() => onDismissTask(task.id)}
          onRetry={() => onRetryTask(task)}
        />
      ))}
    </div>
  );
};

const PendingRow: React.FC<{
  task: GenerationTask;
  connectionLost: boolean;
  onDismiss: () => void;
  onRetry: () => void;
}> = ({ task, connectionLost, onDismiss, onRetry }) => {
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const copyError = () =>
    navigator.clipboard
      .writeText(`${task.error || ""}\n\n${task.errorDetail || ""}`)
      .then(() => setCopied(true))
      .catch(() => {});
  const active = task.status === "queued" || task.status === "running";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const elapsed = Math.max(0, Math.floor((now - task.createdAt) / 1000));
  const failed = task.status === "failed";
  const pct = typeof task.progress === "number" && task.progress > 0 ? Math.min(100, task.progress * 100) : null;

  return (
    <div className="flex animate-fade-up items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
      <div
        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg opacity-60"
        style={coverStyle(task.prompt + task.createdAt)}
      >
        {active && !connectionLost && (
          <span className="absolute inset-y-0 left-0 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium text-zinc-100">{trackTitle(task.prompt)}</p>
        {failed ? (
          <>
          <p className="mt-0.5 flex items-start gap-1.5 text-[13px] text-rose-300">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-4 min-w-0 break-words">{task.error || "Não foi possível criar. Verifique o Colab."}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {task.params && (
              <button type="button" onClick={onRetry} className="btn-ghost">
                <RotateCcw className="h-4 w-4" />
                Tentar de novo
              </button>
            )}
            {task.errorDetail && (
              <button type="button" onClick={copyError} className="btn-ghost">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copiado" : "Copiar erro"}
              </button>
            )}
            <button type="button" onClick={onDismiss} className="icon-btn ml-auto" aria-label="Remover">
              <X className="h-4 w-4" />
            </button>
          </div>
          </>
        ) : connectionLost ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-amber-200">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            Aguardando o Colab voltar…{" "}
            <span className="tabular-nums text-zinc-500">{formatTime(elapsed)}</span>
          </p>
        ) : (
          <>
            <p className="mt-0.5 text-[13px] text-zinc-400">
              {stageLabel(task)} <span className="tabular-nums text-zinc-500">{formatTime(elapsed)}</span>
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
              {pct !== null ? (
                <div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${pct}%` }} />
              ) : (
                <div className="h-full w-1/3 animate-shimmer rounded-full bg-brand" />
              )}
            </div>
          </>
        )}
        {active && confirming && (
          <div className="mt-2 space-y-1.5">
            <p className="text-[13px] text-zinc-300">
              Cancelar e remover esta música? O Colab ainda pode terminar o que já começou.
            </p>
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={onDismiss} className="btn-ghost text-rose-300">
                <X className="h-4 w-4" />
                Sim, cancelar
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="btn-ghost">
                Continuar gerando
              </button>
            </div>
          </div>
        )}
        {active && !confirming && (
          <button type="button" onClick={() => setConfirming(true)} className="btn-ghost mt-1.5">
            <X className="h-4 w-4" />
            Cancelar
          </button>
        )}
      </div>
    </div>
  );
};
