"use client";

import React, { useState } from "react";
import { GenerationResult } from "../lib/types";
import { downloadFile } from "../lib/download";
import { fileNameFor, formatTime, trackTitle } from "../lib/cover";
import { Cover } from "./Cover";
import { CornerUpLeft, Download, Music, Scissors, Search, Trash2 } from "lucide-react";

interface HistoryListProps {
  history: GenerationResult[];
  onPlayResult: (result: GenerationResult) => void;
  onDeleteResult: (id: string) => void;
  onClearHistory: () => void;
  onUsePrompt: (prompt: string, lyrics?: string) => void;
  onRepaint: (result: GenerationResult) => void;
  activeResultId?: string;
  isPlaying?: boolean;
  header?: React.ReactNode;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  history,
  onPlayResult,
  onDeleteResult,
  onClearHistory,
  onUsePrompt,
  onRepaint,
  activeResultId,
  isPlaying,
  header,
}) => {
  const [search, setSearch] = useState("");

  const q = search.trim().toLowerCase();
  const filtered = q
    ? history.filter((i) => i.prompt.toLowerCase().includes(q) || (i.lyrics || "").toLowerCase().includes(q))
    : history;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[20px] font-semibold tracking-tight text-white">Suas músicas</h2>
          <p className="hint">
            {history.length === 0
              ? "Ficam salvas neste navegador"
              : `${history.length} ${history.length === 1 ? "música" : "músicas"} · salvas neste navegador`}
          </p>
        </div>
        {history.length > 0 && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar"
                className="field py-2 pl-9"
              />
            </div>
            <button type="button" onClick={onClearHistory} className="btn-ghost text-zinc-500">
              Limpar
            </button>
          </div>
        )}
      </div>

      {header}

      {history.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-dashed border-white/[0.08] px-6 py-16 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.04]">
            <Music className="h-5 w-5 text-zinc-400" />
          </div>
          <p className="mt-4 text-[15px] font-medium text-zinc-200">Nenhuma música ainda</p>
          <p className="hint mt-1 max-w-xs">
            Descreva um estilo, escreva uma letra (ou escolha instrumental) e clique em Criar.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-[14px] text-zinc-500">Nada encontrado para &ldquo;{search}&rdquo;.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-white/[0.04]">
          {filtered.map((item) => {
            const isCurrent = activeResultId === item.id;
            const date = new Date(item.createdAt).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "short",
            });
            const meta = [item.bpm ? `${item.bpm} BPM` : null, item.keyScale || null].filter(Boolean);

            return (
              <li
                key={item.id}
                className={`group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 transition ${
                  isCurrent ? "bg-white/[0.05]" : "hover:bg-white/[0.03]"
                }`}
              >
                <Cover
                  seed={item.id}
                  size={52}
                  isActive={isCurrent}
                  isPlaying={isPlaying}
                  onClick={() => onPlayResult(item)}
                />

                <button
                  type="button"
                  onClick={() => onPlayResult(item)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className={`truncate text-[15px] font-medium ${isCurrent ? "text-violet-200" : "text-zinc-100"}`}>
                    {trackTitle(item.prompt)}
                    {item.variationIndex > 1 && (
                      <span className="ml-1.5 text-[12px] font-normal text-zinc-500">v{item.variationIndex}</span>
                    )}
                  </p>
                  <p className="truncate text-[13px] text-zinc-500">{item.prompt}</p>
                  {meta.length > 0 && (
                    <div className="mt-1 hidden gap-1.5 sm:flex">
                      {meta.map((m) => (
                        <span
                          key={m as string}
                          className="rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[11px] text-zinc-400"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  )}
                </button>

                <div className="hidden w-16 shrink-0 whitespace-nowrap text-right text-[13px] tabular-nums text-zinc-500 sm:block lg:hidden xl:block">
                  {date}
                </div>
                <div className="w-10 shrink-0 text-right text-[13px] tabular-nums text-zinc-400">
                  {formatTime(item.duration)}
                </div>

                <div className="flex shrink-0 items-center sm:opacity-60 sm:transition sm:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => onUsePrompt(item.prompt, item.lyrics)}
                    className="icon-btn hidden sm:inline-flex lg:hidden xl:inline-flex"
                    title="Reusar estilo e letra"
                    aria-label="Reusar estilo e letra"
                  >
                    <CornerUpLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(item.fileUrl, fileNameFor(item.prompt, item.fileUrl), item.id)}
                    className="icon-btn"
                    title="Baixar"
                    aria-label="Baixar"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteResult(item.id)}
                    className="icon-btn hover:text-rose-300"
                    title="Excluir"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Own line, so it never squeezes the title */}
                <div className="-mt-1 w-full pl-16">
                  <button type="button" onClick={() => onRepaint(item)} className="btn-ghost -ml-2 py-1 text-[13px]">
                    <Scissors className="h-3.5 w-3.5" />
                    Refazer trecho
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
