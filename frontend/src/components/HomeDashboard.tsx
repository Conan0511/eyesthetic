import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Sparkles, Upload } from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";
import { HeroShowcase } from "./HeroShowcase";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

const VISUAL_CARDS: Array<{
  id: EnhancementModeId;
  title: string;
  image: string;
  accent: string;
}> = [
  {
    id: "portrait",
    title: "Portrait Glow",
    image: "/showcase-after.jpg",
    accent: "from-[#f43f5e]/40",
  },
  {
    id: "night",
    title: "Night Rescue",
    image: "/showcase-night-after.jpg",
    accent: "from-[#6366f1]/40",
  },
  {
    id: "color",
    title: "Ultra HD Color",
    image: "/showcase-scenic-after.jpg",
    accent: "from-[#0ea5e9]/40",
  },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onSelectFile,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingModeRef = useRef<EnhancementModeId>("auto");
  const [windowDrag, setWindowDrag] = useState(false);

  const openPicker = (mode: EnhancementModeId = "auto") => {
    pendingModeRef.current = mode;
    inputRef.current?.click();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0], pendingModeRef.current);
  };

  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter += 1;
      setWindowDrag(true);
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter -= 1;
      if (dragCounter <= 0) {
        dragCounter = 0;
        setWindowDrag(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setWindowDrag(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        onSelectFile(e.dataTransfer.files[0], "auto");
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [onSelectFile]);

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 pt-8 pb-16 sm:pt-12 sm:pb-20 space-y-14 sm:space-y-16">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Full-Window Drop Veil */}
      {windowDrag && (
        <div className="fixed inset-0 z-50 bg-[#090b12]/88 backdrop-blur-xl flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-md aspect-[4/3] rounded-[32px] border-2 border-dashed border-[#fb7185] cinema-glass flex flex-col items-center justify-center text-center p-8 gap-4">
            <div className="w-16 h-16 rounded-2xl coral-btn flex items-center justify-center">
              <Upload className="w-8 h-8 text-white" />
            </div>
            <p className="font-display text-2xl font-bold text-white">Drop to Enhance</p>
          </div>
        </div>
      )}

      {/* VIVID CINEMA HERO */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-5 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#ff5e62] via-[#f43f5e] to-[#fb923c] p-[1.5px] shadow-[0_6px_20px_-4px_rgba(244,63,94,0.6)]">
              <span className="w-full h-full rounded-[10.5px] bg-[#0d101b] flex items-center justify-center">
                <svg viewBox="0 0 28 28" className="w-4 h-4">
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
            <span className="font-display text-lg font-bold tracking-tight text-white">
              Eyesthetic
            </span>
          </div>

          <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.04]">
            Make Every Shot{" "}
            <span className="bg-gradient-to-r from-[#ff6b6b] via-[#fb7185] to-[#fbbf24] bg-clip-text text-transparent">
              Crystal Clear.
            </span>
          </h1>

          {/* Big Tactile Upload Drop Box (Zero Small Clutter!) */}
          <div
            onClick={() => openPicker("auto")}
            className="group cursor-pointer rounded-[28px] p-7 cinema-glass hover:border-[#fb7185]/60 transition-all shadow-[0_20px_50px_-15px_rgba(0,0,0,0.55)] text-center space-y-5"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl coral-btn flex items-center justify-center group-hover:scale-105 transition">
              <Upload className="w-7 h-7 text-white" />
            </div>

            <div className="space-y-1">
              <p className="font-display text-xl font-bold text-white">
                Upload Photo or Video
              </p>
              <p className="text-sm text-white/60">
                Or drop anywhere on this page
              </p>
            </div>

            <span className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full coral-btn text-white text-base font-semibold transition">
              <Sparkles className="w-4 h-4" />
              <span>Auto Enhance</span>
            </span>
          </div>
        </div>

        <div className="lg:col-span-7">
          <HeroShowcase />
        </div>
      </section>

      {/* BIG PHOTO-BACKED VISUAL MODE CARDS (Rich Photography, Zero Small Paragraphs!) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {VISUAL_CARDS.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => openPicker(card.id)}
            className="group relative aspect-[16/10] rounded-[26px] overflow-hidden border border-white/12 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.65)] text-left cursor-pointer"
          >
            <img
              src={card.image}
              alt={card.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-500"
            />
            <div
              className={`absolute inset-0 bg-gradient-to-t from-[#090b12]/90 via-[#090b12]/25 to-transparent`}
            />
            <div
              className={`absolute inset-0 bg-gradient-to-tr ${card.accent} to-transparent opacity-0 group-hover:opacity-100 transition duration-300`}
            />
            <div className="absolute inset-x-5 bottom-5 flex items-center justify-between">
              <span className="font-display text-xl font-bold text-white drop-shadow">
                {card.title}
              </span>
              <span className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/25 group-hover:bg-white group-hover:text-[#090b12] text-white flex items-center justify-center transition">
                <ArrowUpRight className="w-5 h-5" />
              </span>
            </div>
          </button>
        ))}
      </section>
    </main>
  );
};
