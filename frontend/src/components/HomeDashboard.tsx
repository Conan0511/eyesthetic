import React, { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import type { Capabilities, EnhancementModeId } from "../types";
import { HeroShowcase } from "./HeroShowcase";

interface HomeDashboardProps {
  capabilities: Capabilities | null;
  onSelectFile: (file: File, initialMode?: EnhancementModeId) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onSelectFile,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [windowDrag, setWindowDrag] = useState(false);

  const openPicker = () => {
    inputRef.current?.click();
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0], "auto");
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
    <main className="min-h-[calc(100vh-64px)] flex items-center">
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
        <div className="fixed inset-0 z-50 bg-white/90 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-md aspect-[4/3] rounded-3xl border-2 border-dashed border-[#0d0d0d] bg-[#f7f6f3] flex flex-col items-center justify-center text-center p-8 gap-3">
            <Upload className="w-9 h-9 text-[#0d0d0d]" />
            <p className="text-2xl font-semibold tracking-tight text-[#0d0d0d]">
              Drop to Enhance
            </p>
          </div>
        </div>
      )}

      {/* ULTRA-CLEAN HERO: Big Title + 1 Big Button + Real Photo Showcase */}
      <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-8 text-center lg:text-left">
            <h1 className="text-5xl sm:text-6xl font-semibold tracking-[-0.035em] text-[#0d0d0d] leading-[1.04]">
              Enhance Photos{" "}
              <span className="font-serif-editorial italic font-normal text-[56px] sm:text-[68px]">
                &amp;
              </span>{" "}
              Videos.
            </h1>

            <p className="text-base sm:text-lg text-[#666666] leading-relaxed max-w-sm mx-auto lg:mx-0">
              One tap. Instant clarity.
            </p>

            <div>
              <button
                type="button"
                onClick={openPicker}
                className="inline-flex items-center justify-center gap-3 px-9 py-4.5 rounded-full bg-[#0d0d0d] hover:bg-[#262626] active:scale-[0.98] text-white text-base font-medium shadow-[0_18px_36px_-14px_rgba(0,0,0,0.45)] transition cursor-pointer"
              >
                <Upload className="w-5 h-5" />
                <span>Upload File</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroShowcase />
          </div>
        </div>
      </section>
    </main>
  );
};
