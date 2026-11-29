"use client";

import React from "react";
import { Pause, Play } from "lucide-react";
import { coverStyle } from "../lib/cover";

interface CoverProps {
  seed: string;
  size?: number;
  isActive?: boolean;
  isPlaying?: boolean;
  onClick?: () => void;
  className?: string;
}

export const Equalizer: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span className={`flex h-3.5 items-end gap-[2px] ${className}`} aria-hidden>
    {[0, 0.2, 0.4].map((d) => (
      <span
        key={d}
        className="w-[3px] origin-bottom animate-eq rounded-full bg-white"
        style={{ height: "100%", animationDelay: `${d}s` }}
      />
    ))}
  </span>
);

export const Cover: React.FC<CoverProps> = ({
  seed,
  size = 48,
  isActive,
  isPlaying,
  onClick,
  className = "",
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={isActive && isPlaying ? "Pausar" : "Tocar"}
    className={`group/cover relative shrink-0 overflow-hidden rounded-lg ring-1 ring-white/10 ${className}`}
    style={{ width: size, height: size, ...coverStyle(seed) }}
  >
    <span
      className={`absolute inset-0 grid place-items-center bg-black/45 transition-opacity ${
        isActive ? "opacity-100" : "opacity-0 group-hover/cover:opacity-100 group-focus-visible/cover:opacity-100"
      }`}
    >
      {isActive && isPlaying ? (
        <>
          <Equalizer className="group-hover/cover:hidden" />
          <Pause className="hidden h-4 w-4 fill-white text-white group-hover/cover:block" />
        </>
      ) : (
        <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
      )}
    </span>
  </button>
);
