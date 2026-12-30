import React, { useRef, useState } from "react";
import {
  Film,
  Image as ImageIcon,
  Moon,
  Palette,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
  Waves,
} from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

const MODE_CARDS: Array<{
  id: EnhancementModeId;
  title: string;
  badge: string;
  description: string;
  gradient: string;
  icon: React.ReactNode;
}> = [
  {
    id: "ai_uhd",
    title: "AI Ultra HD",
    badge: "Flagship",
    description: "Reconstructs blurry details & upscales photos and clips to crisp 2K / 4K.",
    gradient: "from-violet-600/25 via-fuchsia-600/15 to-transparent border-violet-500/30",
    icon: <Sparkles className="w-5 h-5 text-violet-300" />,
  },
  {
    id: "portrait",
    title: "Portrait Clarity",
    badge: "Face AI",
    description: "Natural skin polish, subtle virtual fill-light & razor-sharp eyes without plastic look.",
    gradient: "from-pink-600/25 via-rose-600/15 to-transparent border-pink-500/30",
    icon: <UserCheck className="w-5 h-5 text-pink-300" />,
  },
  {
    id: "night",
    title: "Night View",
    badge: "Low Light",
    description: "Lifts dark shadows, scrubs heavy low-light grain & keeps night skies clean.",
    gradient: "from-indigo-600/25 via-blue-600/15 to-transparent border-indigo-500/30",
    icon: <Moon className="w-5 h-5 text-indigo-300" />,
  },
  {
    id: "old_restore",
    title: "Old Restore",
    badge: "Revive",
    description: "Fixes faded colors, yellowing casts, scratches & heavy social-media compression.",
    gradient: "from-amber-600/25 via-orange-600/15 to-transparent border-amber-500/30",
    icon: <Wand2 className="w-5 h-5 text-amber-300" />,
  },
  {
    id: "denoise",
    title: "Pro Denoise",
    badge: "Clean",
    description: "Scrubs ISO speckles & compression blocks while keeping sharp edges intact.",
    gradient: "from-cyan-600/25 via-teal-600/15 to-transparent border-cyan-500/30",
    icon: <Waves className="w-5 h-5 text-cyan-300" />,
  },
  {
    id: "color",
    title: "Vivid Color",
    badge: "HDR Pop",
    description: "Filmic contrast curve and skin-safe vibrance that makes dull shots come alive.",
    gradient: "from-emerald-600/25 via-lime-600/15 to-transparent border-emerald-500/30",
    icon: <Palette className="w-5 h-5 text-emerald-300" />,
  },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  capabilities,
  onSelectFile,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingModeRef = useRef<EnhancementModeId>("ai_uhd");
  const [dragActive, setDragActive] = useState(false);

  const openPicker = (mode: EnhancementModeId = "ai_uhd") => {
    pendingModeRef.current = mode;
    inputRef.current?.click();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0], pendingModeRef.current);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Hero Section */}
      <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-xs font-medium text-violet-200 mb-4">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          <span>
            {capabilities?.realesrgan_available
              ? "Local GPU AI Active · 100% Free & Private"
              : "Wink-Inspired Photo & Video Enhancement Studio"}
          </span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-3">
          Turn Blurry Shots Into{" "}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
            Crystal Clear HD
          </span>
        </h1>
        <p className="text-sm sm:text-base text-zinc-400">
          Drop any photo or video to upscale resolution, rescue dark night footage, polish portraits,
          and compare results side-by-side with zero watermarks or credits.
        </p>
      </div>

      {/* Primary Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          pendingModeRef.current = "ai_uhd";
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => openPicker("ai_uhd")}
        className={`relative group cursor-pointer rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all mb-10 ${
          dragActive
            ? "border-violet-400 bg-violet-500/10 scale-[1.01]"
            : "border-zinc-800 bg-zinc-900/50 hover:border-violet-500/50 hover:bg-zinc-900/80"
        }`}
      >
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-500 p-[1.5px] shadow-[0_0_30px_rgba(139,92,246,0.3)] group-hover:scale-105 transition">
          <div className="w-full h-full rounded-[15px] bg-zinc-950 flex items-center justify-center">
            <Upload className="w-7 h-7 text-violet-200" />
          </div>
        </div>
        <h2 className="text-lg sm:text-xl font-semibold text-white mb-1.5">
          Tap to Upload Photo or Video
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mb-5">
          Or drag and drop right here · Works on Linux & iPhone 11 Safari
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800">
            <ImageIcon className="w-3.5 h-3.5 text-violet-400" />
            JPG, PNG, WEBP, BMP
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800">
            <Film className="w-3.5 h-3.5 text-cyan-400" />
            MP4, MOV, MKV, WEBM
          </span>
        </div>
      </div>

      {/* Wink-Style Task-First Mode Cards */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Or Start With a Restoration Tool
        </h3>
        <span className="text-xs text-zinc-500">Pick a mode to upload directly</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODE_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => openPicker(card.id)}
            className={`group text-left p-5 rounded-2xl bg-gradient-to-br ${card.gradient} border hover:scale-[1.015] active:scale-[0.99] transition-all bg-zinc-900/60`}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="w-10 h-10 rounded-xl bg-zinc-950/80 border border-white/10 flex items-center justify-center">
                {card.icon}
              </div>
              <span className="px-2 py-0.5 rounded-full bg-zinc-950/70 border border-white/10 text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                {card.badge}
              </span>
            </div>
            <h4 className="font-semibold text-base text-white mb-1 group-hover:text-violet-200 transition">
              {card.title}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">{card.description}</p>
          </button>
        ))}
      </div>
    </main>
  );
};
