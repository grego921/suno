"use client";

import React from "react";
import { BackendConfig } from "../lib/types";
import { BRAND, BRAND_TAGLINE, REPO_URL } from "../lib/brand";
import { Github, Library, Loader2, Settings, Sparkles } from "lucide-react";

export type View = "create" | "library";

export const Logo: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div className="flex items-center gap-2.5">
    <div className="relative grid h-8 w-8 place-items-center overflow-hidden rounded-[10px] bg-brand shadow-lg shadow-fuchsia-900/30">
      <div className="flex h-3.5 items-end gap-[2px]">
        {[0.55, 1, 0.75, 0.4].map((h, i) => (
          <span key={i} className="w-[3px] rounded-full bg-white" style={{ height: `${h * 100}%` }} />
        ))}
      </div>
    </div>
    {!compact && (
      <div className="leading-tight">
        <div className="font-display text-[17px] font-semibold tracking-tight text-white">{BRAND}</div>
        <div className="text-[11px] text-zinc-500">{BRAND_TAGLINE}</div>
      </div>
    )}
  </div>
);

export const ConnectionStatus: React.FC<{
  config: BackendConfig;
  onClick: () => void;
  variant?: "pill" | "card";
}> = ({ config, onClick, variant = "pill" }) => {
  const state = config.isChecking ? "checking" : config.isConnected ? "online" : "offline";
  const dot =
    state === "online" ? "bg-emerald-400" : state === "checking" ? "bg-amber-400" : "bg-zinc-500";
  const text =
    state === "online" ? "Servidor conectado" : state === "checking" ? "Conectando…" : "Desconectado";

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-left transition hover:border-white/15 hover:bg-white/[0.04]"
      >
        <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-200">
          {state === "checking" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
          ) : (
            <span className="relative flex h-2 w-2">
              {state === "online" && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${dot}`} />
            </span>
          )}
          {text}
        </div>
        <p className="mt-1 text-[12px] leading-snug text-zinc-500">
          {state === "online"
            ? `GPU do Colab${config.latencyMs !== undefined ? ` · ${config.latencyMs} ms` : ""}`
            : "Clique para colar o link do Colab"}
        </p>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-zinc-300 transition hover:border-white/20"
    >
      {state === "checking" ? (
        <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
      ) : (
        <span className={`h-2 w-2 rounded-full ${dot}`} />
      )}
      {state === "online" ? "Online" : state === "checking" ? "Conectando" : "Conectar"}
    </button>
  );
};

interface SidebarProps {
  config: BackendConfig;
  view: View;
  onChangeView: (v: View) => void;
  onOpenSettings: () => void;
  libraryCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  config,
  view,
  onChangeView,
  onOpenSettings,
  libraryCount,
}) => {
  const item = (v: View, label: string, Icon: React.ElementType, badge?: number) => (
    <button
      type="button"
      onClick={() => onChangeView(v)}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition ${
        view === v ? "bg-white/[0.07] text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
      }`}
    >
      <Icon className="h-[18px] w-[18px]" />
      <span className="flex-1 text-left">{label}</span>
      {badge ? <span className="text-[12px] tabular-nums text-zinc-500">{badge}</span> : null}
    </button>
  );

  return (
    <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col border-r border-white/[0.05] bg-ink-950/60 px-3 py-5 backdrop-blur-xl lg:flex">
      <div className="px-2">
        <Logo />
      </div>

      <nav className="mt-8 space-y-1">
        {item("create", "Criar", Sparkles)}
        {item("library", "Biblioteca", Library, libraryCount)}
      </nav>

      <div className="mt-auto space-y-2">
        <ConnectionStatus config={config} onClick={onOpenSettings} variant="card" />
        <div className="flex items-center gap-1 px-1">
          <button type="button" onClick={onOpenSettings} className="btn-ghost flex-1 justify-start">
            <Settings className="h-4 w-4" /> Configurações
          </button>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="icon-btn"
            aria-label="Código no GitHub"
            title="Código no GitHub"
          >
            <Github className="h-4 w-4" />
          </a>
        </div>
      </div>
    </aside>
  );
};

export const MobileHeader: React.FC<{
  config: BackendConfig;
  view: View;
  onChangeView: (v: View) => void;
  onOpenSettings: () => void;
  libraryCount: number;
}> = ({ config, view, onChangeView, onOpenSettings, libraryCount }) => (
  <header className="sticky top-0 z-30 border-b border-white/[0.05] bg-ink-950/80 backdrop-blur-xl lg:hidden">
    <div className="flex items-center justify-between px-4 py-3">
      <Logo />
      <div className="flex items-center gap-1">
        <ConnectionStatus config={config} onClick={onOpenSettings} />
        <button type="button" onClick={onOpenSettings} className="icon-btn" aria-label="Configurações">
          <Settings className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
    <div className="px-4 pb-3">
      <div className="seg">
        <button
          type="button"
          onClick={() => onChangeView("create")}
          className={`seg-item ${view === "create" ? "seg-item-active" : ""}`}
        >
          <Sparkles className="h-4 w-4" /> Criar
        </button>
        <button
          type="button"
          onClick={() => onChangeView("library")}
          className={`seg-item ${view === "library" ? "seg-item-active" : ""}`}
        >
          <Library className="h-4 w-4" /> Biblioteca
          {libraryCount > 0 && <span className="text-zinc-500">{libraryCount}</span>}
        </button>
      </div>
    </div>
  </header>
);
