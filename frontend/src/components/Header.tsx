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
    <header className="sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-[#eae9e5]">
      <div className="max-w-[1260px] mx-auto px-5 sm:px-8 h-full flex items-center justify-between gap-4">
        {/* Precision Wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group text-left"
        >
          <span className="w-7 h-7 rounded-lg bg-[#0d0d0d] flex items-center justify-center group-hover:scale-105 transition">
            <svg viewBox="0 0 28 28" className="w-4 h-4">
              <path
                d="M3 14 C7.5 7.5, 20.5 7.5, 25 14 C20.5 20.5, 7.5 20.5, 3 14 Z"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="14" r="3.4" fill="#ffffff" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#0d0d0d]">
            Eyesthetic
          </span>
          {inStudio && (
            <span className="hidden sm:inline-block font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8a8a8a] pl-2 border-l border-[#e5e4e0]">
              Studio
            </span>
          )}
        </button>

        {/* Quiet Editorial Navigation */}
        <nav className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#555555] hover:text-[#0d0d0d] hover:bg-[#f4f3f0] transition"
            title="Connect from your iPhone 11"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">iPhone</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#555555] hover:text-[#0d0d0d] hover:bg-[#f4f3f0] transition"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Library</span>
            {historyCount > 0 && (
              <span className="font-mono-tech text-[10px] px-1.5 py-0.2 rounded-full bg-[#0d0d0d] text-white leading-4">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-full text-[#555555] hover:text-[#0d0d0d] hover:bg-[#f4f3f0] transition"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </nav>
      </div>
    </header>
  );
};
