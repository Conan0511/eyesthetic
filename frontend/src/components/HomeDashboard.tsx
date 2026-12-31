import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Moon,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
} from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

const QUICK_VIBES: Array<{
  id: EnhancementModeId;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  {
    id: "auto",
    label: "Auto Magic",
    hint: "Best for anything",
    icon: <Sparkles className="w-4 h-4 text-violet-300" />,
  },
  {
    id: "portrait",
    label: "Portrait",
    hint: "Clear faces & skin",
    icon: <UserCheck className="w-4 h-4 text-pink-300" />,
  },
  {
    id: "night",
    label: "Night Fix",
    hint: "Brighten dark shots",
    icon: <Moon className="w-4 h-4 text-indigo-300" />,
  },
  {
    id: "old_restore",
    label: "Old Photo",
    hint: "Revive faded memories",
    icon: <Wand2 className="w-4 h-4 text-amber-300" />,
  },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onSelectFile,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingModeRef = useRef<EnhancementModeId>("auto");
  const [dragActive, setDragActive] = useState(false);

  const openPicker = (mode: EnhancementModeId = "auto") => {
    pendingModeRef.current = mode;
    inputRef.current?.click();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0], pendingModeRef.current);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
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

      {/* Clean Wink-Style Hero */}
      <div className="text-center mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-xs font-medium text-violet-200 mb-4">
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
          <span>1-Click Automatic AI · Free & No Watermarks</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-3">
          Make Any Photo or Video{" "}
          <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
            Crystal Clear
          </span>
        </h1>
        <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
          Just pick your file. Eyesthetic automatically detects blur, dark lighting, or faces and
          enhances it in one tap — no complicated settings.
        </p>
      </div>

      {/* Big Inviting 1-Click Auto Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          pendingModeRef.current = "auto";
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => openPicker("auto")}
        className={`relative group cursor-pointer rounded-3xl border-2 border-dashed p-9 sm:p-14 text-center transition-all mb-8 ${
          dragActive
            ? "border-violet-400 bg-violet-500/10 scale-[1.01]"
            : "border-zinc-700/80 bg-zinc-900/60 hover:border-violet-400/70 hover:bg-zinc-900"
        }`}
      >
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-500 to-cyan-400 flex items-center justify-center shadow-[0_0_35px_rgba(139,92,246,0.45)] group-hover:scale-105 transition">
          <Upload className="w-7 h-7 text-white" />
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
          Choose Photo or Video to Auto-Enhance
        </h2>
        <p className="text-xs sm:text-sm text-zinc-400 mb-6">
          Enhancement starts automatically as soon as you pick a file
        </p>

        <span className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 text-white font-semibold text-sm shadow-lg shadow-violet-600/30 group-hover:brightness-110 transition">
          <Sparkles className="w-4 h-4" />
          <span>Select Photo or Video</span>
        </span>

        <div className="flex items-center justify-center gap-4 mt-6 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <ImageIcon className="w-3.5 h-3.5 text-zinc-400" /> Photos (JPG, PNG, WEBP)
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Film className="w-3.5 h-3.5 text-zinc-400" /> Videos (MP4, MOV, WEBM)
          </span>
        </div>
      </div>

      {/* Simple 3-Step Trust Strip */}
      <div className="grid grid-cols-3 gap-3 mb-10 text-center">
        {[
          { num: "1", text: "Pick any blurry or dark file" },
          { num: "2", text: "AI fixes it automatically" },
          { num: "3", text: "Swipe Before/After & Save" },
        ].map((step) => (
          <div
            key={step.num}
            className="p-3 rounded-2xl bg-zinc-900/45 border border-zinc-800/80 flex flex-col items-center gap-1.5"
          >
            <div className="w-6 h-6 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-300 text-xs font-bold flex items-center justify-center">
              {step.num}
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-300 leading-snug">{step.text}</p>
          </div>
        ))}
      </div>

      {/* Optional Quick-Start Presets (Clean, Minimal) */}
      <div className="text-center">
        <p className="text-xs text-zinc-500 mb-3 flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500" />
          <span>Or jump straight into a specific fix:</span>
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {QUICK_VIBES.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => openPicker(v.id)}
              className="flex flex-col items-center gap-1 p-3.5 rounded-2xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800 hover:border-violet-500/40 transition"
            >
              <div className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center mb-1">
                {v.icon}
              </div>
              <span className="text-xs font-semibold text-zinc-100">{v.label}</span>
              <span className="text-[10px] text-zinc-500">{v.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
};
