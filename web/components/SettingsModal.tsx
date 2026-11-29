"use client";

import React, { useEffect, useState } from "react";
import { BackendConfig, ServerStats } from "../lib/types";
import { checkHealth } from "../lib/api";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, X } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: BackendConfig;
  onSaveConfig: (apiUrl: string, token: string) => void;
  stats?: ServerStats | null;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, config, onSaveConfig, stats }) => {
  const [apiUrl, setApiUrl] = useState(config.apiUrl);
  const [token, setToken] = useState(config.token);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok?: boolean; latencyMs?: number; error?: string } | null>(null);

  // Sync fields with the saved config every time the modal opens
  useEffect(() => {
    if (isOpen) {
      setApiUrl(config.apiUrl);
      setToken(config.token);
      setTestResult(null);
    }
  }, [isOpen, config.apiUrl, config.token]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Accepts the full link printed by Colab (…?api=…&token=…) pasted in the URL field
  const handleUrlChange = (v: string) => {
    try {
      const u = new URL(v.trim());
      const api = u.searchParams.get("api");
      const tk = u.searchParams.get("token");
      if (api) {
        setApiUrl(api);
        if (tk) setToken(tk);
        return;
      }
    } catch {}
    setApiUrl(v);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    setTestResult(await checkHealth(apiUrl.trim(), token.trim()));
    setTesting(false);
  };

  const handleSave = () => {
    onSaveConfig(apiUrl.trim().replace(/\/+$/, ""), token.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg animate-fade-up rounded-t-2xl border border-white/[0.08] bg-ink-900 shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 p-5 pb-0 sm:p-6 sm:pb-0">
          <div>
            <h2 id="settings-title" className="font-display text-[19px] font-semibold tracking-tight text-white">
              Conectar ao Colab
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-zinc-400">
              Rode o notebook no Google Colab e abra o link que ele mostrar. Ou cole aqui o endereço e o token.
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-1" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div className="space-y-1.5">
            <label htmlFor="api-url" className="label">
              Endereço do servidor
            </label>
            <input
              id="api-url"
              type="url"
              value={apiUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://xxxx.trycloudflare.com"
              autoComplete="off"
              spellCheck={false}
              className="field"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="api-token" className="label">
              Token
            </label>
            <div className="relative">
              <input
                id="api-token"
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Token mostrado pelo Colab"
                autoComplete="off"
                spellCheck={false}
                className="field pr-11 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="icon-btn absolute right-1 top-1/2 -translate-y-1/2"
                aria-label={showToken ? "Ocultar token" : "Mostrar token"}
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2.5 rounded-xl p-3 text-[14px] ${
                testResult.ok ? "bg-emerald-500/10 text-emerald-200" : "bg-rose-500/10 text-rose-200"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p className="font-medium">{testResult.ok ? "Conexão funcionando" : "Não foi possível conectar"}</p>
                <p className="text-[13px] opacity-80">
                  {testResult.ok ? `Resposta em ${testResult.latencyMs} ms` : testResult.error}
                </p>
              </div>
            </div>
          )}

          {stats && config.isConnected && (
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ["Criando", stats.jobs?.running ?? 0],
                ["Na fila", stats.queue_size ?? 0],
                ["Concluídas", stats.jobs?.succeeded ?? 0],
              ].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-white/[0.03] px-2 py-2.5">
                  <div className="font-display text-[18px] font-semibold tabular-nums text-white">{v}</div>
                  <div className="text-[12px] text-zinc-500">{k}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-white/[0.06] p-5 sm:flex-row sm:justify-between sm:p-6 sm:py-4">
          <button type="button" onClick={handleTest} disabled={testing || !apiUrl.trim()} className="btn-secondary">
            {testing && <Loader2 className="h-4 w-4 animate-spin" />}
            Testar conexão
          </button>
          <button type="button" onClick={handleSave} disabled={!apiUrl.trim()} className="btn-primary">
            Salvar e conectar
          </button>
        </div>
      </div>
    </div>
  );
};
