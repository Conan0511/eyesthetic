import React from "react";
import { History, Settings } from "lucide-react";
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
    <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 group"
        >
          <span className="w-8 h-8 rounded-xl bg-[#0d0d0d] flex items-center justify-center group-hover:scale-105 transition">
            <svg viewBox="0 0 28 28" className="w-4 h-4">
              <path
                d="M3 14 C7.5 7.5, 20.5 7.5, 25 14 C20.5 20.5, 7.5 20.5, 3 14 Z"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="14" r="3.4" fill="#ffffff" />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-tight text-[#0d0d0d]">
            Eyesthetic
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            className="relative p-2.5 rounded-full text-[#333333] hover:bg-[#f3f2ef] transition"
            title="Saved"
          >
            <History className="w-5 h-5" />
            {historyCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0d0d0d]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2.5 rounded-full text-[#333333] hover:bg-[#f3f2ef] transition"
            title="iPhone & Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
