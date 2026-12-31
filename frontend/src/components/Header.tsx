import React from "react";
import { History, Settings, Smartphone, Sparkles } from "lucide-react";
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
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-xl">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group text-left"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 p-[1.5px] shadow-[0_0_20px_rgba(139,92,246,0.35)]">
            <div className="w-full h-full rounded-[10px] bg-zinc-950 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-violet-300 group-hover:scale-110 transition" />
            </div>
          </div>
          <div>
            <span className="font-bold tracking-tight text-base sm:text-lg bg-gradient-to-r from-white via-violet-100 to-cyan-200 bg-clip-text text-transparent block leading-tight">
              Eyesthetic
            </span>
            <span className="text-[11px] text-zinc-500 leading-none hidden sm:block">
              1-Click AI Enhancer
            </span>
          </div>
        </button>

        {/* Minimal Beginner-Friendly Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
            title="Open on your iPhone 11"
          >
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">Use on iPhone</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
          >
            <History className="w-4 h-4 text-violet-400" />
            <span className="hidden sm:inline">Saved</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-violet-600 text-white font-semibold leading-none">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
