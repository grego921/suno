"use client";

import React, { useEffect, useRef, useState } from "react";
import { BackendConfig, GenerationParams, GenerationResult, GenerationTask, ServerStats } from "../lib/types";
import {
  checkHealth,
  DEFAULT_ARRANGEMENT,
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
  updateHistoryItem,
} from "../lib/storage";
import { cacheFromUrl, clearAudio, deleteAudio, getAudio, saveAudio } from "../lib/audioStore";
import { AudioInput, PickedAudio, readDuration, repaintAudio, validateSource } from "../components/AudioInput";
import { fileNameFor } from "../lib/cover";

import { MobileHeader, Sidebar, View } from "../components/Header";
import { PromptEditor } from "../components/PromptEditor";
import { SoundPicker } from "../components/SoundPicker";
import { captionExtras } from "../lib/caption";
import { effectiveDuration } from "../lib/lyrics";
import { LyricsEditor } from "../components/LyricsEditor";
import { AdvancedSettings } from "../components/AdvancedSettings";
import { GenerationQueue } from "../components/GenerationQueue";
import { HistoryList } from "../components/HistoryList";
import { AudioPlayer } from "../components/AudioPlayer";
import { SettingsModal } from "../components/SettingsModal";

import { AlertCircle, Loader2, Sparkles, WifiOff, X } from "lucide-react";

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
    duration: 180,
    autoDuration: true,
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
    voice: "auto",
    instruments: [],
  });

  const [picked, setPicked] = useState<PickedAudio | null>(null);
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
    markNetwork(res.ok);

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

  // ---------- Connection heartbeat ----------
  // Pings Colab every 15 s (and right away when the tab comes back to the front).
  // Two failures in a row = connection lost; songs in production stay waiting, never discarded.
  const failRef = useRef(0);
  const [failStreak, setFailStreak] = useState(0);
  const markNetwork = (ok: boolean) => {
    failRef.current = ok ? 0 : failRef.current + 1;
    setFailStreak(failRef.current);
  };

  useEffect(() => {
    if (!config.apiUrl) return;
    let stopped = false;
    const tick = async () => {
      const r = await checkHealth(config.apiUrl, config.token);
      if (stopped) return;
      markNetwork(r.ok);
      setConfig((prev) =>
        prev.apiUrl !== config.apiUrl
          ? prev
          : {
              ...prev,
              isConnected: r.ok || failRef.current < 2,
              latencyMs: r.ok ? r.latencyMs : prev.latencyMs,
              error: r.ok ? undefined : r.error,
            }
      );
    };
    const id = setInterval(tick, 15000);
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", tick);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", tick);
    };
  }, [config.apiUrl, config.token]);

  const connectionLost = !!config.apiUrl && failStreak >= 2;

  const patchTask = (id: string, patch: Partial<GenerationTask>) =>
    setTasks((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...patch } : t));
      saveStoredTasks(updated);
      return updated;
    });

  // Saves finished songs inside the browser so they survive Colab shutting down
  const keepInBrowser = (results: GenerationResult[]) => {
    results.forEach(async (r) => {
      if (await cacheFromUrl(r.id, r.fileUrl)) {
        updateHistoryItem(r.id, { saved: true });
        setHistory(getStoredHistory());
      }
    });
  };

  // Songs the user cancelled or removed: an answer already on its way must not bring them back
  const dismissedRef = useRef(new Set<string>());

  // ---------- Poll running tasks ----------
  useEffect(() => {
    const activeTasks = tasks.filter((t) => t.status === "queued" || t.status === "running");
    if (activeTasks.length === 0 || !config.apiUrl) return;

    const interval = setInterval(async () => {
      for (const task of activeTasks) {
        let res;
        try {
          res = await queryTaskStatus(config, task.taskId);
        } catch {
          // Network/tunnel problem: keep waiting, the heartbeat shows the warning
          markNetwork(false);
          continue;
        }
        markNetwork(true);
        if (dismissedRef.current.has(task.id)) continue;

        if (res.status === "succeeded") {
          patchTask(task.id, { status: "succeeded", results: res.results, progress: 1 });
          if (task.params?.source) deleteAudio(task.params.source.id);
          res.results.forEach((r) => saveResultToHistory(r));
          setHistory(getStoredHistory());
          keepInBrowser(res.results);
          if (res.results.length > 0 && !currentTrack) {
            setCurrentTrack(res.results[0]);
            setIsPlaying(true);
          }
        } else if (res.status === "failed") {
          patchTask(task.id, { status: "failed", error: res.error, errorDetail: res.errorDetail });
        } else {
          // "Lost" = the server had already started this song and now no longer knows it (Colab restarted).
          // A song still waiting in line may legitimately have no data yet, so it only times out after 60 min
          // (long songs on a T4 take a while).
          const missing = res.found ? 0 : (task.missing || 0) + 1;
          const wasSeen = !!task.stage || (task.progress || 0) > 0;
          const tooOld = Date.now() - task.createdAt > 60 * 60 * 1000;
          if ((wasSeen && missing >= 8) || tooOld) {
            patchTask(task.id, {
              status: "failed",
              error: "O Colab reiniciou e esta música se perdeu. Toque em Tentar de novo.",
            });
          } else {
            patchTask(task.id, {
              status: "running",
              missing,
              progress: res.progress ?? task.progress,
              stage: res.stage ?? task.stage,
            });
          }
        }
      }
    }, 3000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, config, currentTrack]);

  // Keeps the phone screen on while a song is being made (polling stops when the phone sleeps)
  const activeCount = tasks.filter((t) => t.status === "queued" || t.status === "running").length;
  useEffect(() => {
    if (activeCount === 0 || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: any = null;
    let done = false;
    const request = async () => {
      try {
        lock = await (navigator as any).wakeLock.request("screen");
      } catch {}
    };
    request();
    const onVisible = () => document.visibilityState === "visible" && !done && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release?.().catch(() => {});
    };
  }, [activeCount > 0]);

  const requireConnection = () => {
    if (!config.apiUrl) {
      setIsSettingsOpen(true);
      return false;
    }
    return true;
  };

  const submitTask = async (p: GenerationParams, replaceId?: string, file?: Blob) => {
    let sourceFile = file;
    if (p.source && !sourceFile) sourceFile = (await getAudio(p.source.id)) || undefined;
    const { taskId, queuePosition } = await releaseGenerationTask(config, p, sourceFile);
    // Keep the uploaded audio so "Tentar de novo" works even after reloading the page
    if (p.source && file) await saveAudio(p.source.id, file).catch(() => {});
    const newTask: GenerationTask = {
      id: `task-${Date.now()}`,
      taskId,
      prompt: p.prompt,
      lyrics: p.isInstrumental ? "" : p.lyrics,
      status: "queued",
      queuePosition,
      createdAt: Date.now(),
      duration: p.source && p.source.mode !== "reference" ? Math.round(p.source.duration) : effectiveDuration(p),
      batchSize: p.batchSize,
      results: [],
      params: p,
    };
    setTasks((prev) => {
      const rest = replaceId ? prev.filter((t) => t.id !== replaceId) : prev;
      const updated = [newTask, ...rest];
      saveStoredTasks(updated);
      return updated;
    });
  };

  const handleRetryTask = async (task: GenerationTask) => {
    if (!task.params || !requireConnection()) return;
    try {
      await submitTask(task.params, task.id);
    } catch (err: any) {
      showError(`Não foi possível tentar de novo: ${err.message}`);
    }
  };

  const handleGenerate = async () => {
    if (!params.prompt.trim()) {
      showError("Descreva o estilo da música antes de criar.");
      return;
    }
    const missingLyrics = picked && !params.isInstrumental && !params.lyrics.trim();
    const problem = missingLyrics
      ? "Cole a letra da música no campo Letra (sem ela, a IA não canta). Ou marque Instrumental."
      : picked
      ? validateSource(picked.source)
      : null;
    if (problem) {
      showError(problem);
      return;
    }
    if (!requireConnection()) return;

    setIsCreating(true);
    try {
      await submitTask({ ...params, source: picked?.source }, undefined, picked?.file);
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
      const res = await requestFormatInput(config, params.prompt, params.lyrics, effectiveDuration(params));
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
      clearAudio();
      setHistory([]);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    removeResultFromHistory(id);
    deleteAudio(id);
    setHistory(getStoredHistory());
    if (currentTrack?.id === id) {
      setIsPlaying(false);
      setCurrentTrack(null);
    }
  };

  const handleDismissTask = (id: string) => {
    dismissedRef.current.add(id);
    const source = tasks.find((t) => t.id === id)?.params?.source;
    if (source) deleteAudio(source.id);
    setTasks((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      saveStoredTasks(updated);
      return updated;
    });
  };

  const handleUsePrompt = (prompt: string, lyrics?: string) => {
    setParams((p) => ({ ...p, prompt, lyrics: lyrics || "", isInstrumental: !lyrics, voice: "auto", instruments: [] }));
    setView("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const audioRef = useRef<HTMLDivElement>(null);

  // Loads a finished song back into the form, ready to redo one stretch of it
  const handleRepaint = async (result: GenerationResult) => {
    try {
      let blob = await getAudio(result.id);
      if (!blob) {
        const resp = await fetch(result.fileUrl);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        blob = await resp.blob();
      }
      const file = new File([blob], fileNameFor(result.prompt, result.fileUrl), { type: blob.type || "audio/mpeg" });
      const duration = await readDuration(file);
      const lyrics = (result.lyrics || "").trim();
      const instrumental = !lyrics || /^\[(inst|instrumental)\]$/i.test(lyrics);
      setPicked(repaintAudio(file, duration));
      setParams((p) => ({
        ...p,
        prompt: result.prompt,
        lyrics: instrumental ? "" : lyrics,
        isInstrumental: instrumental,
        voice: "auto",
        instruments: [],
      }));
      setView("create");
      window.setTimeout(() => audioRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch {
      showError("Não consegui abrir esta música. Se ela é antiga e o Colab mudou, envie o arquivo em Seu áudio.");
    }
  };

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
        reserved={captionExtras(params) ? captionExtras(params).length + 2 : 0}
      />

      <SoundPicker
        params={params}
        onChange={(updates) => setParams((p) => ({ ...p, ...updates }))}
        disabled={isCreating}
        arrangementTooHigh={picked?.source.mode === "cover" && (picked.source.arrangement ?? DEFAULT_ARRANGEMENT) > 0.3}
      />

      <div ref={audioRef} className="scroll-mt-32 lg:scroll-mt-4">
        <AudioInput value={picked} onChange={setPicked} onError={showError} disabled={isCreating} />
      </div>

      {picked && !params.isInstrumental && !params.lyrics.trim() && (
        <p className="-mb-3 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[13px] text-amber-200">
          Cole abaixo a letra da música enviada. A IA não escuta a letra no áudio: sem o texto, ela não canta.
        </p>
      )}

      <LyricsEditor
        lyrics={params.lyrics}
        onChange={(val) => setParams((p) => ({ ...p, lyrics: val }))}
        isInstrumental={params.isInstrumental}
        onToggleInstrumental={(val) => setParams((p) => ({ ...p, isInstrumental: val }))}
        disabled={isCreating}
        audioSeconds={picked?.source.mode === "cover" ? picked.source.duration : undefined}
      />

      <AdvancedSettings
        params={params}
        onChange={(updates) => setParams((p) => ({ ...p, ...updates }))}
        availableModels={config.models}
        disabled={isCreating}
        lockDuration={!!picked && picked.source.mode !== "reference"}
        showTempo={!!picked}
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
      onRepaint={handleRepaint}
      activeResultId={currentTrack?.id}
      isPlaying={isPlaying}
      header={
        <>
          <GenerationQueue
            tasks={tasks}
            onDismissTask={handleDismissTask}
            onRetryTask={handleRetryTask}
            connectionLost={connectionLost}
          />
          {activeCount > 0 && !connectionLost && (
            <p className="hint">
              Pode deixar esta página aberta: ela confere o Colab a cada poucos segundos. A primeira música depois de
              ligar o Colab pode levar alguns minutos.
            </p>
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

      {connectionLost && (
        <div className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
          <div className="flex w-full max-w-lg animate-fade-up items-start gap-3 rounded-xl border border-amber-400/20 bg-ink-800/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1 text-[13px] leading-snug">
              <p className="font-medium text-amber-100">Sem resposta do Colab · tentando reconectar</p>
              <p className="mt-0.5 text-zinc-400">
                Se a célula do Colab ainda está rodando, ela religa sozinha e mostra um link novo. Abra esse link (ou cole
                aqui). {activeCount > 0 && "As músicas em produção continuam esperando."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1.5 text-[13px] font-medium text-white transition hover:bg-white/15"
            >
              Colar link
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className={`fixed inset-x-0 z-50 flex justify-center px-4 ${connectionLost ? "top-32" : "top-4"}`}>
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
