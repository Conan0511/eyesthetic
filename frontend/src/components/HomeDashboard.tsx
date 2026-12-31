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

      {/* Full-Page Warm Drop Overlay */}
      {windowDrag && (
        <div className="fixed inset-0 z-50 bg-[#f5f0e8]/92 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-md aspect-[4/3] rounded-[32px] border-2 border-dashed border-[#c85a32] bg-[#fcfbf8] flex flex-col items-center justify-center text-center p-8 gap-3 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-[#c85a32]/12 text-[#c85a32] flex items-center justify-center">
              <Upload className="w-7 h-7" />
            </div>
            <p className="text-2xl font-semibold tracking-tight text-[#1e1916]">
              Drop to Enhance
            </p>
          </div>
        </div>
      )}

      {/* WARM ATELIER HERO — Clean, Uncluttered, Rich Color */}
      <section className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-10 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-5 space-y-7 text-center lg:text-left">
            <h1 className="text-5xl sm:text-6xl font-semibold tracking-[-0.035em] text-[#1e1916] leading-[1.03]">
              Enhance Photos{" "}
              <span className="font-serif-editorial italic font-normal text-[#c85a32] text-[58px] sm:text-[72px]">
                &amp;
              </span>{" "}
              Videos.
            </h1>

            <p className="text-base sm:text-lg text-[#6f645b] leading-relaxed max-w-sm mx-auto lg:mx-0">
              One tap. Instant clarity.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={openPicker}
                className="inline-flex items-center justify-center gap-3 px-9 py-4.5 rounded-full bg-[#c85a32] hover:bg-[#b04822] active:scale-[0.98] text-[#fcfbf8] text-base font-medium shadow-[0_18px_38px_-10px_rgba(200,90,50,0.5)] transition cursor-pointer"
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
