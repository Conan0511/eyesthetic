import React from "react";
import { Cpu, History, Settings, Smartphone, Sparkles } from "lucide-react";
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
  capabilities,
  historyCount,
  inStudio,
  onGoHome,
  onOpenHistory,
  onOpenSettings,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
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
            <div className="flex items-center gap-2">
              <span className="font-bold tracking-tight text-base sm:text-lg bg-gradient-to-r from-white via-violet-100 to-cyan-200 bg-clip-text text-transparent">
                Eyesthetic
              </span>
              {inStudio && (
                <span className="hidden sm:inline-block text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/70">
                  Studio
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 leading-none hidden sm:block">
              AI Photo & Video Restoration
            </p>
          </div>
        </button>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {capabilities && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-300 transition"
              title="View local AI engine & GPU details"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  capabilities.realesrgan_available ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <Cpu className="w-3.5 h-3.5 text-zinc-400" />
              <span className="max-w-[180px] truncate">
                {capabilities.realesrgan_available
                  ? `GPU AI Ready · ${capabilities.gpu_name.split("(")[0].trim()}`
                  : "FFmpeg + CV Engine"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
            title="Connect from your iPhone 11"
          >
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">iPhone Access</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
          >
            <History className="w-4 h-4 text-violet-400" />
            <span className="hidden sm:inline">History</span>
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
            title="Engine & Cloud AI Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
