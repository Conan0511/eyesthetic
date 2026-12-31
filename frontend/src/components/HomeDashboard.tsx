import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Upload } from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";
import { HeroShowcase } from "./HeroShowcase";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

const MODES_INDEX: Array<{
  num: string;
  id: EnhancementModeId;
  title: string;
  desc: string;
}> = [
  {
    num: "01",
    id: "auto",
    title: "Auto Magic",
    desc: "Reads lighting, detail & noise automatically.",
  },
  {
    num: "02",
    id: "portrait",
    title: "Portrait",
    desc: "Natural skin polish and subtle face clarity.",
  },
  {
    num: "03",
    id: "night",
    title: "Night Rescue",
    desc: "Lifts dark shadows without grainy skies.",
  },
  {
    num: "04",
    id: "old_restore",
    title: "Old Photo",
    desc: "Revives faded tones and vintage color casts.",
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

  // Full-window drag & drop so users can drop a file literally anywhere on the page
  useEffect(() => {
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter += 1;
      setWindowDrag(true);
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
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
      pendingModeRef.current = "auto";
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
    <main className="relative">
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

      {/* Full-Page Drop Overlay */}
      {windowDrag && (
        <div className="fixed inset-0 z-50 bg-white/85 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-lg aspect-[16/10] rounded-3xl border-2 border-dashed border-[#0d0d0d] bg-[#f7f6f3] flex flex-col items-center justify-center text-center p-8">
            <Upload className="w-8 h-8 text-[#0d0d0d] mb-3" />
            <p className="text-xl font-semibold tracking-tight text-[#0d0d0d]">
              Drop to enhance automatically
            </p>
            <p className="text-xs text-[#6b6b6b] mt-1">
              Supports photos & videos — zero setup needed
            </p>
          </div>
        </div>
      )}

      {/* EDITORIAL SPLIT HERO */}
      <section className="max-w-[1260px] mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left Column: Crisp Editorial Copy & Single Iconic CTA */}
          <div className="lg:col-span-5 space-y-7">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#737373]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>One-Click Restoration Studio</span>
            </div>

            <h1 className="text-[44px] sm:text-[56px] lg:text-[62px] font-semibold tracking-[-0.038em] text-[#0d0d0d] leading-[1.02]">
              Bring every shot into{" "}
              <span className="font-serif-editorial italic font-normal text-[50px] sm:text-[64px] lg:text-[70px] tracking-[-0.01em]">
                sharp
              </span>{" "}
              focus.
            </h1>

            <p className="text-[15px] text-[#5c5c5c] leading-relaxed max-w-md">
              Drop any photo or video. Eyesthetic automatically cleans compression noise, smooths
              jagged edges, and restores fine detail — right on your device, completely free.
            </p>

            {/* Primary Upload Action */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openPicker("auto")}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-full bg-[#0d0d0d] hover:bg-[#262626] active:scale-[0.99] text-white text-sm font-medium tracking-[-0.01em] shadow-[0_14px_32px_-12px_rgba(0,0,0,0.45)] transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Photo or Video</span>
                </button>
              </div>
              <p className="text-xs text-[#8a8a8a]">
                Or drag & drop anywhere on this page · Enhances automatically
              </p>
            </div>

            {/* Quiet Leica-Style Spec Strip */}
            <div className="pt-5 border-t border-[#eae9e5] flex flex-wrap items-center gap-x-5 gap-y-2 font-mono-tech text-[11px] uppercase tracking-[0.08em] text-[#8a8a8a]">
              <span>JPG · PNG · WEBP</span>
              <span className="text-[#d4d2cd]">/</span>
              <span>MP4 · MOV · WEBM</span>
              <span className="text-[#d4d2cd]">/</span>
              <span>No Watermarks</span>
            </div>
          </div>

          {/* Right Column: Real Editorial Before/After Portrait */}
          <div className="lg:col-span-7">
            <HeroShowcase />
          </div>
        </div>
      </section>

      {/* ARCHITECTURAL 4-COLUMN MODE INDEX */}
      <section className="border-t border-[#eae9e5] bg-[#faf9f7]">
        <div className="max-w-[1260px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#eae9e5]">
            {MODES_INDEX.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openPicker(item.id)}
                className="group text-left py-7 sm:px-6 first:sm:pl-0 last:sm:pr-0 hover:bg-[#f2f1ed]/70 transition cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[11px] text-[#9a9a9a] tracking-[0.12em]">
                    {item.num}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#a3a3a3] group-hover:text-[#0d0d0d] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                </div>
                <div>
                  <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#0d0d0d] mb-1">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#6b6b6b] leading-relaxed">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
