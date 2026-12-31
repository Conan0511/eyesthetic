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
    <header className="sticky top-0 z-30 h-16 bg-[#f5f0e8]/80 backdrop-blur-md border-b border-[#e4ddd2]/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-full flex items-center justify-between">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-3 group"
        >
          <span className="w-9 h-9 rounded-xl bg-[#1e1916] shadow-[0_6px_16px_-4px_rgba(30,25,22,0.35)] flex items-center justify-center group-hover:scale-105 transition">
            <svg viewBox="0 0 28 28" className="w-5 h-5">
              <path
                d="M3 14 C7.5 7.5, 20.5 7.5, 25 14 C20.5 20.5, 7.5 20.5, 3 14 Z"
                fill="none"
                stroke="#f5f0e8"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="14" r="3.8" fill="#c85a32" />
              <circle cx="15.3" cy="12.7" r="1.1" fill="#f5f0e8" />
            </svg>
          </span>
          <span className="text-lg font-semibold tracking-tight text-[#1e1916]">
            Eyesthetic
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            className="relative p-2.5 rounded-full text-[#4a413b] hover:text-[#1e1916] hover:bg-[#eae2d6] transition"
            title="Saved"
          >
            <History className="w-5 h-5" />
            {historyCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#c85a32]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2.5 rounded-full text-[#4a413b] hover:text-[#1e1916] hover:bg-[#eae2d6] transition"
            title="iPhone & Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
