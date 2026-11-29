"use client";

import React, { useEffect, useRef, useState } from "react";
import { GenerationResult } from "../lib/types";
import { downloadFile } from "../lib/download";
import { fileNameFor, formatTime, trackTitle } from "../lib/cover";
import { playableUrl } from "../lib/audioStore";
import { Cover } from "./Cover";
import { Download, Pause, Play, Repeat, Volume2, VolumeX, X } from "lucide-react";

interface AudioPlayerProps {
  currentTrack: GenerationResult | null;
  isPlaying: boolean;
  onPlayPause: () => void;
  onClose: () => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ currentTrack, isPlaying, onPlayPause, onClose }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    if (!currentTrack) return;
    let cancelled = false;
    let blobUrl: string | null = null;
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);
    setError(null);
    // Prefer the copy saved in the browser; fall back to the Colab URL
    playableUrl(currentTrack.id, currentTrack.fileUrl).then((src) => {
      if (src.startsWith("blob:")) blobUrl = src;
      const a = audioRef.current;
      if (cancelled || !a) return;
      a.src = src;
      a.currentTime = 0;
      if (isPlayingRef.current) a.play().catch(() => {});
    });
    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [currentTrack]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) a.play().catch(() => {});
    else a.pause();
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  if (!currentTrack) return <audio ref={audioRef} className="hidden" />;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setCurrentTime(v);
    if (audioRef.current) audioRef.current.currentTime = v;
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 animate-fade-up border-t border-white/[0.06] bg-ink-900/90 backdrop-blur-2xl lg:left-[232px]">
      <audio
        ref={audioRef}
        loop={isLooping}
        onTimeUpdate={() => audioRef.current && setCurrentTime(audioRef.current.currentTime)}
        onLoadedMetadata={() => audioRef.current && setDuration(audioRef.current.duration || currentTrack.duration)}
        onEnded={() => !isLooping && onPlayPause()}
        onError={() =>
          setError(
            currentTrack.saved
              ? "Não foi possível tocar este arquivo."
              : "Esta música não foi salva no navegador e o Colab que a criou não está mais ligado."
          )
        }
      />

      {/* Mobile: thin progress line on top */}
      <div className="h-[2px] w-full bg-white/[0.06] sm:hidden">
        <div className="h-full bg-brand" style={{ width: `${progress}%` }} />
      </div>

      <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-3 py-2.5 sm:gap-6 sm:px-5 sm:py-3">
        {/* Track info */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:w-[30%] sm:flex-none">
          <Cover seed={currentTrack.id} size={44} isActive isPlaying={isPlaying} onClick={onPlayPause} />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium text-white">{trackTitle(currentTrack.prompt)}</p>
            <p className={`truncate text-[12px] ${error ? "text-rose-300" : "text-zinc-500"}`}>
              {error || currentTrack.prompt}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 sm:flex-1 sm:flex-col sm:gap-1">
          <div className="flex items-center gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsLooping(!isLooping)}
              className={`icon-btn hidden sm:inline-flex ${isLooping ? "text-violet-300" : ""}`}
              title="Repetir"
              aria-pressed={isLooping}
            >
              <Repeat className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onPlayPause}
              className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink-950 transition hover:scale-105 active:scale-95"
              aria-label={isPlaying ? "Pausar" : "Tocar"}
            >
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => downloadFile(currentTrack.fileUrl, fileNameFor(currentTrack.prompt, currentTrack.fileUrl), currentTrack.id)}
              className="icon-btn"
              title="Baixar"
              aria-label="Baixar"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden w-full max-w-xl items-center gap-2.5 sm:flex">
            <span className="w-10 text-right text-[12px] tabular-nums text-zinc-500">{formatTime(currentTime)}</span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={seek}
              className="range min-w-0 flex-1"
              style={{ ["--fill" as any]: `${progress}%` }}
              aria-label="Posição"
            />
            <span className="w-10 text-[12px] tabular-nums text-zinc-500">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Volume & close */}
        <div className="hidden w-[30%] items-center justify-end gap-2 md:flex">
          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className="icon-btn"
            aria-label={isMuted ? "Ativar som" : "Silenciar"}
          >
            {isMuted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => {
              setVolume(parseFloat(e.target.value));
              setIsMuted(false);
            }}
            className="range w-24"
            style={{ ["--fill" as any]: `${(isMuted ? 0 : volume) * 100}%` }}
            aria-label="Volume"
          />
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Fechar player">
            <X className="h-4 w-4" />
          </button>
        </div>
        <button type="button" onClick={onClose} className="icon-btn md:hidden" aria-label="Fechar player">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
