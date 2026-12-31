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
  inStudio,
  onGoHome,
  onOpenHistory,
  onOpenSettings,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/[0.06] bg-white/75 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Eyesthetic Pearl Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group text-left"
        >
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-500 p-[1.5px] shadow-[0_6px_18px_-4px_rgba(99,102,241,0.45)] group-hover:scale-[1.03] transition">
            <div className="w-full h-full rounded-[14.5px] bg-white flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="w-5 h-5">
                <defs>
                  <linearGradient id="brandEye" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#6366f1" />
                    <stop offset="55%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#0ea5e9" />
                  </linearGradient>
                </defs>
                <path
                  d="M3.5 16 C8 8.5, 24 8.5, 28.5 16 C24 23.5, 8 23.5, 3.5 16 Z"
                  fill="none"
                  stroke="url(#brandEye)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <circle cx="16" cy="16" r="4.5" fill="url(#brandEye)" />
                <circle cx="17.6" cy="14.4" r="1.4" fill="#ffffff" />
              </svg>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold tracking-tight text-lg text-slate-900 leading-none">
                Eyesthetic
              </span>
              {inStudio && (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-600 border border-indigo-100">
                  Studio
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 leading-none hidden sm:block mt-0.5">
              AI Photo & Video Clarity
            </span>
          </div>
        </button>

        {/* Clean Airy Action Pills */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-xs font-medium text-slate-700 shadow-xs transition"
            title="Open on your iPhone 11"
          >
            <Smartphone className="w-3.5 h-3.5 text-sky-500" />
            <span className="hidden sm:inline">iPhone Access</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-xs font-medium text-slate-700 shadow-xs transition"
          >
            <History className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Saved</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-indigo-600 text-white font-semibold leading-none">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-600 shadow-xs transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
