import React, { useCallback, useEffect, useRef, useState } from "react";

export const HeroShowcase: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(48);
  const [dragging, setDragging] = useState(false);
  const userInteractedRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (userInteractedRef.current) return;
      const t = (now - start) / 1000;
      setSplit(50 + Math.sin(t * 0.75) * 22);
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
      className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden bg-[#f3f2ef] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.2)] select-none touch-none cursor-ew-resize"
    >
      <img
        src="/showcase-after.jpg"
        alt="Enhanced portrait"
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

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

      <div
        className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_12px_rgba(0,0,0,0.4)] pointer-events-none"
        style={{ left: `${split}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white text-[#0d0d0d] shadow-[0_4px_18px_rgba(0,0,0,0.28)] flex items-center justify-center text-sm font-semibold gap-0.5">
          <span>‹</span>
          <span>›</span>
        </div>
      </div>
    </div>
  );
};
