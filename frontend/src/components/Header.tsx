import React from "react";
import { History, Settings, Smartphone } from "lucide-react";
import type { Capabilities } from "../types";

interface HeaderProps {
  capabilities: Capabilities | null;
  historyCount: number;
  inStudio: boolean;
  onGoHome: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  historyCount,
  onGoHome,
  onOpenHistory,
  onOpenSettings,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-[#090b12]/75 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-3 group"
        >
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff5e62] via-[#f43f5e] to-[#fb923c] p-[1.5px] shadow-[0_6px_22px_-4px_rgba(244,63,94,0.6)] group-hover:scale-105 transition">
            <span className="w-full h-full rounded-[10.5px] bg-[#0d101b] flex items-center justify-center">
              <svg viewBox="0 0 28 28" className="w-5 h-5">
                <path
                  d="M3 14 C7.5 7.5, 20.5 7.5, 25 14 C20.5 20.5, 7.5 20.5, 3 14 Z"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <circle cx="14" cy="14" r="3.8" fill="#fb7185" />
                <circle cx="15.3" cy="12.7" r="1.2" fill="#ffffff" />
              </svg>
            </span>
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            Eyesthetic
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-sm font-medium text-white/90 transition"
          >
            <Smartphone className="w-4 h-4 text-[#fb923c]" />
            <span>iPhone</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="relative inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-sm font-medium text-white/90 transition"
          >
            <History className="w-4 h-4 text-[#fb7185]" />
            <span className="hidden sm:inline">Saved</span>
            {historyCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white/85 transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
