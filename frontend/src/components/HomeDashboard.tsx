import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Film,
  Image as ImageIcon,
  Moon,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
} from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";
import { HeroShowcase } from "./HeroShowcase";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

const FEATURE_CARDS: Array<{
  id: EnhancementModeId;
  title: string;
  desc: string;
  tag: string;
  iconBg: string;
  icon: React.ReactNode;
}> = [
  {
    id: "auto",
    title: "Auto Magic",
    desc: "Detects blur, noise, faces, or lighting and enhances automatically.",
    tag: "1-Click",
    iconBg: "bg-indigo-50 text-indigo-600 border-indigo-100",
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    id: "portrait",
    title: "Portrait Glow",
    desc: "Natural skin polish, subtle face fill-light & clean eye clarity.",
    tag: "Face AI",
    iconBg: "bg-rose-50 text-rose-500 border-rose-100",
    icon: <UserCheck className="w-4 h-4" />,
  },
  {
    id: "night",
    title: "Night Rescue",
    desc: "Brightens dim scenes & scrubs dark grain while keeping skies clean.",
    tag: "Low Light",
    iconBg: "bg-sky-50 text-sky-600 border-sky-100",
    icon: <Moon className="w-4 h-4" />,
  },
  {
    id: "old_restore",
    title: "Old Photo Fix",
    desc: "Restores faded vintage tones, yellowing & heavy compression.",
    tag: "Revive",
    iconBg: "bg-amber-50 text-amber-600 border-amber-100",
    icon: <Wand2 className="w-4 h-4" />,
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
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-16 sm:pt-14 sm:pb-24">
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

      {/* WINK.AI SPLIT HERO: Left Upload CTA + Right Live Interactive Before/After Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-14 sm:mb-20">
        {/* Left: Editorial Copy + 1-Click Upload Card */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-indigo-100 shadow-xs text-xs font-medium text-indigo-600">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>1-Click Automatic AI · Free & Private</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.08]">
              Restore Clarity.{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-500 to-sky-500 bg-clip-text text-transparent">
                Effortlessly.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed max-w-lg">
              Drop any photo or video. Eyesthetic automatically cleans noise, smooths edges, and
              brings out crisp fine details in one tap — zero complicated menus.
            </p>
          </div>

          {/* Primary Frosted Pearl Upload Dropzone */}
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
            className={`group cursor-pointer rounded-[26px] p-6 sm:p-7 border-2 border-dashed transition-all ${
              dragActive
                ? "border-indigo-500 bg-indigo-50/70 scale-[1.01]"
                : "border-slate-200/90 glass-panel hover:border-indigo-300 hover:shadow-[0_18px_45px_-16px_rgba(99,102,241,0.22)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-500 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(99,102,241,0.55)] group-hover:scale-105 transition">
                <Upload className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold text-base sm:text-lg text-slate-900">
                  Upload Photo or Video
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Starts enhancing automatically · Drag & drop or tap to browse
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-slate-900 group-hover:bg-indigo-600 text-white text-xs font-semibold transition shrink-0">
                <span>Start</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-4 pt-4 border-t border-slate-900/[0.06] text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
                JPG, PNG, WEBP
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-sky-400" />
                MP4, MOV, WEBM
              </span>
              <span>·</span>
              <span>No Watermarks</span>
            </div>
          </div>
        </div>

        {/* Right: Live Interactive Before/After Showcase */}
        <div className="lg:col-span-6">
          <HeroShowcase />
        </div>
      </section>

      {/* CLEAN WINK-STYLE QUICK TOOLS ROW */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-slate-400">
            Quick Enhancement Tools
          </h2>
          <span className="text-xs text-slate-400">Tap any card to upload directly</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURE_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => openPicker(card.id)}
              className="group text-left p-5 rounded-3xl glass-panel hover:bg-white hover:-translate-y-0.5 hover:border-indigo-200/80 transition-all"
            >
              <div className="flex items-center justify-between mb-3.5">
                <div
                  className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${card.iconBg}`}
                >
                  {card.icon}
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {card.tag}
                </span>
              </div>
              <h3 className="font-display font-bold text-base text-slate-900 group-hover:text-indigo-600 transition mb-1">
                {card.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">{card.desc}</p>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
};
