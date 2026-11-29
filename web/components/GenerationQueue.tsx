"use client";

import React, { useEffect, useState } from "react";
import { GenerationTask } from "../lib/types";
import { coverStyle, formatTime, trackTitle } from "../lib/cover";
import { AlertCircle, X } from "lucide-react";

interface GenerationQueueProps {
  tasks: GenerationTask[];
  onDismissTask: (id: string) => void;
}

/** Shows songs that are still being created (and recent failures). */
export const GenerationQueue: React.FC<GenerationQueueProps> = ({ tasks, onDismissTask }) => {
  const visible = tasks.filter((t) => t.status !== "succeeded");
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      {visible.map((task) => (
        <PendingRow key={task.id} task={task} onDismiss={() => onDismissTask(task.id)} />
      ))}
    </div>
  );
};

const PendingRow: React.FC<{ task: GenerationTask; onDismiss: () => void }> = ({ task, onDismiss }) => {
  const [now, setNow] = useState(Date.now());
  const active = task.status === "queued" || task.status === "running";

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const elapsed = Math.max(0, Math.floor((now - task.createdAt) / 1000));
  const failed = task.status === "failed";

  return (
    <div className="flex animate-fade-up items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
      <div
        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg opacity-60"
        style={coverStyle(task.prompt + task.createdAt)}
      >
        {active && (
          <span className="absolute inset-y-0 left-0 w-1/2 animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium text-zinc-100">{trackTitle(task.prompt)}</p>
        {failed ? (
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-rose-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="line-clamp-2">{task.error || "Não foi possível criar. Verifique o Colab."}</span>
          </p>
        ) : (
          <>
            <p className="mt-0.5 text-[13px] text-zinc-400">
              {task.status === "queued" && (task.queuePosition || 0) > 1
                ? `Na fila (posição ${task.queuePosition})…`
                : "Criando sua música…"}{" "}
              <span className="tabular-nums text-zinc-500">{formatTime(elapsed)}</span>
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full w-1/3 animate-shimmer rounded-full bg-brand" />
            </div>
          </>
        )}
      </div>

      {failed && (
        <button type="button" onClick={onDismiss} className="icon-btn" aria-label="Remover">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
