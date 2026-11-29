"use client";

import React, { useEffect, useState } from "react";
import { BackendConfig, GenerationParams, GenerationResult, GenerationTask, ServerStats } from "../lib/types";
import {
  checkHealth,
  fetchAvailableModels,
  fetchServerStats,
  queryTaskStatus,
  releaseGenerationTask,
  requestFormatInput,
  requestRandomSample,
} from "../lib/api";
import {
  clearHistory,
  extractAndSaveUrlParams,
  getStoredConfig,
  getStoredHistory,
  getStoredTasks,
  removeResultFromHistory,
  saveResultToHistory,
  saveStoredConfig,
  saveStoredTasks,
} from "../lib/storage";

import { MobileHeader, Sidebar, View } from "../components/Header";
import { PromptEditor } from "../components/PromptEditor";
import { LyricsEditor } from "../components/LyricsEditor";
import { AdvancedSettings } from "../components/AdvancedSettings";
import { GenerationQueue } from "../components/GenerationQueue";
import { HistoryList } from "../components/HistoryList";
import { AudioPlayer } from "../components/AudioPlayer";
import { SettingsModal } from "../components/SettingsModal";

import { AlertCircle, Loader2, Sparkles, X } from "lucide-react";

export default function HomePage() {
  const [config, setConfig] = useState<BackendConfig>({
    apiUrl: "",
    token: "",
    isConnected: false,
    isChecking: false,
    models: ["acestep-v15-turbo"],
    defaultModel: "acestep-v15-turbo",
  });
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [view, setView] = useState<View>("create");
  const [notice, setNotice] = useState<string | null>(null);

  const [params, setParams] = useState<GenerationParams>({
    prompt: "",
    lyrics: "",
    isInstrumental: false,
    duration: 60,
    batchSize: 1,
    model: "acestep-v15-turbo",
    inferenceSteps: 8,
    guidanceScale: 7.0,
    seed: 42,
    useRandomSeed: true,
    bpm: undefined,
    keyScale: "auto",
    timeSignature: "auto",
    vocalLanguage: "pt",
    audioFormat: "mp3",
    thinking: false,
  });

  const [isCreating, setIsCreating] = useState(false);
  const [isInspiring, setIsInspiring] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [history, setHistory] = useState<GenerationResult[]>([]);

  const [currentTrack, setCurrentTrack] = useState<GenerationResult | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    extractAndSaveUrlParams();
    const storedCfg = getStoredConfig();
    setConfig((c) => ({ ...c, ...storedCfg, models: c.models }));
    setHistory(getStoredHistory());
    setTasks(getStoredTasks());
    if (storedCfg.apiUrl) testConnection(storedCfg.apiUrl, storedCfg.token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showError = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((n) => (n === msg ? null : n)), 7000);
  };

  const testConnection = async (apiUrl: string, token: string) => {
    setConfig((prev) => ({ ...prev, isChecking: true }));
    const res = await checkHealth(apiUrl, token);

    let models = ["acestep-v15-turbo"];
    let defaultModel = "acestep-v15-turbo";

    if (res.ok) {
      const modelInfo = await fetchAvailableModels(apiUrl, token);
      if (modelInfo.models.length > 0) {
        models = modelInfo.models;
        defaultModel = modelInfo.defaultModel;
        setParams((p) => ({ ...p, model: defaultModel }));
      }
      setStats(await fetchServerStats(apiUrl, token));
    }

    setConfig((prev) => ({
      ...prev,
      apiUrl,
      token,
      isConnected: res.ok,
      isChecking: false,
      latencyMs: res.latencyMs,
      error: res.error,
      models,
      defaultModel,
    }));
  };

  // Poll running tasks
  useEffect(() => {
    const activeTasks = tasks.filter((t) => t.status === "queued" || t.status === "running");
    if (activeTasks.length === 0 || !config.apiUrl) return;

    const interval = setInterval(async () => {
      for (const task of activeTasks) {
        try {
          const res = await queryTaskStatus(config, task.taskId);
          if (res.status === "succeeded") {
            setTasks((prev) => {
              const updated = prev.map((t) =>
                t.id === task.id ? { ...t, status: "succeeded" as const, results: res.results } : t
              );
              saveStoredTasks(updated);
              return updated;
            });
            res.results.forEach((r) => saveResultToHistory(r));
            setHistory(getStoredHistory());
            if (res.results.length > 0 && !currentTrack) {
              setCurrentTrack(res.results[0]);
              setIsPlaying(true);
            }
          } else if (res.status === "failed") {
            setTasks((prev) => {
              const updated = prev.map((t) =>
                t.id === task.id ? { ...t, status: "failed" as const, error: res.error } : t
              );
              saveStoredTasks(updated);
              return updated;
            });
          }
        } catch (e) {
          console.warn("Error polling task:", e);
        }
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [tasks, config, currentTrack]);

  const requireConnection = () => {
    if (!config.apiUrl) {
      setIsSettingsOpen(true);
      return false;
    }
    return true;
  };

  const handleGenerate = async () => {
    if (!params.prompt.trim()) {
      showError("Descreva o estilo da música antes de criar.");
      return;
    }
    if (!requireConnection()) return;

    setIsCreating(true);
    try {
      const { taskId, queuePosition } = await releaseGenerationTask(config, params);
      const newTask: GenerationTask = {
        id: `task-${Date.now()}`,
        taskId,
        prompt: params.prompt,
        lyrics: params.isInstrumental ? "" : params.lyrics,
        status: "queued",
        queuePosition,
        createdAt: Date.now(),
        duration: params.duration,
        batchSize: params.batchSize,
        results: [],
      };
      const updated = [newTask, ...tasks];
      setTasks(updated);
      saveStoredTasks(updated);
      if (window.matchMedia("(max-width: 1023px)").matches) {
        setView("library");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err: any) {
      showError(`Não foi possível começar: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleInspireMe = async () => {
    if (!requireConnection()) return;
    setIsInspiring(true);
    try {
      const sample = await requestRandomSample(config, "simple_mode");
      setParams((prev) => ({
        ...prev,
        prompt: sample.caption || prev.prompt,
        lyrics: sample.lyrics || prev.lyrics,
        bpm: sample.bpm || prev.bpm,
        keyScale: sample.key_scale || prev.keyScale,
        timeSignature: sample.time_signature || prev.timeSignature,
        duration: sample.duration || prev.duration,
        vocalLanguage: sample.vocal_language || prev.vocalLanguage,
        isInstrumental: false,
      }));
    } catch (err: any) {
      showError(`Não foi possível gerar uma ideia: ${err.message}`);
    } finally {
      setIsInspiring(false);
    }
  };

  const handleEnhancePrompt = async () => {
    if (!requireConnection()) return;
    setIsEnhancing(true);
    try {
      const res = await requestFormatInput(config, params.prompt, params.lyrics, params.duration);
      setParams((prev) => ({
        ...prev,
        prompt: res.caption || prev.prompt,
        lyrics: res.lyrics || prev.lyrics,
        bpm: res.bpm || prev.bpm,
        keyScale: res.key_scale || prev.keyScale,
      }));
    } catch (err: any) {
      showError(`Não foi possível melhorar o texto: ${err.message}`);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handlePlayResult = (result: GenerationResult) => {
    if (currentTrack?.id === result.id) setIsPlaying(!isPlaying);
    else {
      setCurrentTrack(result);
      setIsPlaying(true);
    }
  };

  const handleSaveConfig = (apiUrl: string, token: string) => {
    saveStoredConfig({ apiUrl, token });
    testConnection(apiUrl, token);
  };

  const handleClearHistory = () => {
    if (confirm("Apagar todas as músicas da biblioteca deste navegador?")) {
      clearHistory();
      setHistory([]);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    removeResultFromHistory(id);
    setHistory(getStoredHistory());
    if (currentTrack?.id === id) {
      setIsPlaying(false);
      setCurrentTrack(null);
    }
  };

  const handleDismissTask = (id: string) => {
    setTasks((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      saveStoredTasks(updated);
      return updated;
    });
  };

  const handleUsePrompt = (prompt: string, lyrics?: string) => {
    setParams((p) => ({ ...p, prompt, lyrics: lyrics || "", isInstrumental: !lyrics }));
    setView("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const activeCount = tasks.filter((t) => t.status === "queued" || t.status === "running").length;
  const canCreate = !isCreating && params.prompt.trim().length > 0;
  const playerPad = currentTrack ? "pb-28" : "pb-8";

  const createPanel = (
    <div className="flex flex-col gap-6">
      <div className="hidden lg:block">
        <h1 className="font-display text-[26px] font-semibold tracking-tight text-white">Criar música</h1>
        <p className="mt-1 text-[14px] text-zinc-400">Descreva o som, escreva a letra e deixe a IA compor.</p>
      </div>

      <PromptEditor
        prompt={params.prompt}
        onChange={(val) => setParams((p) => ({ ...p, prompt: val }))}
        onInspireMe={handleInspireMe}
        onEnhancePrompt={handleEnhancePrompt}
        isInspiring={isInspiring}
        isEnhancing={isEnhancing}
        disabled={isCreating}
      />

      <LyricsEditor
        lyrics={params.lyrics}
        onChange={(val) => setParams((p) => ({ ...p, lyrics: val }))}
        isInstrumental={params.isInstrumental}
        onToggleInstrumental={(val) => setParams((p) => ({ ...p, isInstrumental: val }))}
        disabled={isCreating}
      />

      <AdvancedSettings
        params={params}
        onChange={(updates) => setParams((p) => ({ ...p, ...updates }))}
        availableModels={config.models}
        disabled={isCreating}
      />

      <div className="sticky bottom-0 -mx-4 bg-gradient-to-t from-ink-950 via-ink-950/95 to-transparent px-4 pb-4 pt-6 sm:-mx-6 sm:px-6 lg:mx-0 lg:bg-none lg:px-0 lg:pb-0 lg:pt-0 lg:static">
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!canCreate}
          className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-brand py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-fuchsia-900/25 transition enabled:hover:brightness-110 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" /> Enviando…
            </>
          ) : (
            <>
              <Sparkles className="h-[18px] w-[18px]" />
              Criar {params.batchSize > 1 ? `${params.batchSize} versões` : "música"}
            </>
          )}
        </button>
        {!config.isConnected && !config.isChecking && (
          <p className="mt-2.5 text-center text-[13px] text-zinc-500">
            Servidor desconectado ·{" "}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="font-medium text-zinc-300 underline-offset-4 hover:underline"
            >
              conectar ao Colab
            </button>
          </p>
        )}
      </div>
    </div>
  );

  const libraryPanel = (
    <HistoryList
      history={history}
      onPlayResult={handlePlayResult}
      onDeleteResult={handleDeleteHistoryItem}
      onClearHistory={handleClearHistory}
      onUsePrompt={handleUsePrompt}
      activeResultId={currentTrack?.id}
      isPlaying={isPlaying}
      header={
        <>
          <GenerationQueue tasks={tasks} onDismissTask={handleDismissTask} />
          {activeCount > 0 && (
            <p className="hint">A primeira música depois de ligar o Colab pode levar alguns minutos.</p>
          )}
        </>
      }
    />
  );

  return (
    <div className="relative min-h-dvh">
      <div className="bg-aurora pointer-events-none fixed inset-0" aria-hidden />

      <div className="relative flex min-h-dvh">
        <Sidebar
          config={config}
          view={view}
          onChangeView={setView}
          onOpenSettings={() => setIsSettingsOpen(true)}
          libraryCount={history.length}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader
            config={config}
            view={view}
            onChangeView={setView}
            onOpenSettings={() => setIsSettingsOpen(true)}
            libraryCount={history.length}
          />

          {/* Mobile: one view at a time. Desktop: create + library side by side. */}
          <main
            className={`w-full flex-1 lg:grid ${
              view === "create" ? "lg:grid-cols-[minmax(400px,460px)_1fr]" : "lg:grid-cols-1"
            }`}
          >
            <div
              className={`${view === "create" ? "block" : "hidden"} mx-auto w-full max-w-2xl px-4 pt-5 sm:px-6 lg:mx-0 lg:h-dvh lg:max-w-none lg:overflow-y-auto lg:border-r lg:border-white/[0.05] lg:px-7 lg:pt-8 ${playerPad}`}
            >
              {createPanel}
            </div>
            <div
              className={`${view === "library" ? "block" : "hidden lg:block"} w-full px-4 pt-5 sm:px-6 lg:h-dvh lg:overflow-y-auto lg:px-8 lg:pt-8 ${playerPad}`}
            >
              <div className={`mx-auto w-full ${view === "library" ? "max-w-2xl lg:max-w-5xl" : "max-w-2xl lg:max-w-none"}`}>
                {libraryPanel}
              </div>
            </div>
          </main>
        </div>
      </div>

      {notice && (
        <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
          <div className="flex max-w-md animate-fade-up items-start gap-2.5 rounded-xl border border-rose-400/20 bg-ink-800/95 px-4 py-3 text-[14px] text-rose-100 shadow-2xl backdrop-blur-xl">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={() => setNotice(null)} aria-label="Fechar" className="text-zinc-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <AudioPlayer
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onPlayPause={() => setIsPlaying(!isPlaying)}
        onClose={() => {
          setIsPlaying(false);
          setCurrentTrack(null);
        }}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        onSaveConfig={handleSaveConfig}
        stats={stats}
      />
    </div>
  );
}
