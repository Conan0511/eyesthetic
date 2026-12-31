import React, { useCallback, useEffect, useRef, useState } from "react";

/**
 * Editorial Before/After hero showcase using real golden-hour portrait photography
 * (inspired by Remini.ai, Photoroom, and VSCO).
 */
export const HeroShowcase: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(48);
  const [dragging, setDragging] = useState(false);
  const userInteractedRef = useRef(false);

  // Subtle breathing sweep until user interacts
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (userInteractedRef.current) return;
      const t = (now - start) / 1000;
      setSplit(50 + Math.sin(t * 0.75) * 20);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(4, Math.min(96, pct)));
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      updateFromClientX(e.clientX);
    };
    const onUp = () => setDragging(false);
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragging, updateFromClientX]);

  return (
    <div
      ref={cardRef}
      onPointerDown={(e) => {
        userInteractedRef.current = true;
        setDragging(true);
        updateFromClientX(e.clientX);
      }}
      className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#f3f2ef] border border-[#e7e5e0] shadow-[0_30px_70px_-30px_rgba(0,0,0,0.22)] select-none touch-none cursor-ew-resize"
    >
      {/* AFTER: Crisp Editorial Portrait */}
      <img
        src="/showcase-after.jpg"
        alt="Enhanced editorial portrait"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* BEFORE: Blurry & Compressed Original */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      >
        <img
          src="/showcase-before.jpg"
          alt="Original blurry portrait"
          draggable={false}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Razor-Thin Pure White Divider */}
      <div
        className="absolute top-0 bottom-0 w-[1.5px] bg-white/95 shadow-[0_0_12px_rgba(0,0,0,0.45)] pointer-events-none"
        style={{ left: `${split}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white text-[#0d0d0d] shadow-[0_4px_20px_rgba(0,0,0,0.3)] flex items-center justify-center text-xs font-semibold gap-0.5">
          <span>‹</span>
          <span>›</span>
        </div>
      </div>

      {/* Minimal Monospace Editorial Tags */}
      <div className="absolute bottom-3.5 left-3.5 px-2.5 py-1 rounded-md bg-black/55 backdrop-blur-md font-mono-tech text-[10px] uppercase tracking-[0.12em] text-white/90 pointer-events-none">
        Before
      </div>
      <div className="absolute bottom-3.5 right-3.5 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-md font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#0d0d0d] font-medium pointer-events-none">
        After · Enhanced
      </div>
    </div>
  );
};
