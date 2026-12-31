import React, { useCallback, useEffect, useRef, useState } from "react";

interface DemoScene {
  id: string;
  label: string;
  before: string;
  after: string;
}

const DEMO_SCENES: DemoScene[] = [
  {
    id: "portrait",
    label: "Portrait",
    before: "/showcase-before.jpg",
    after: "/showcase-after.jpg",
  },
  {
    id: "night",
    label: "Night",
    before: "/showcase-night-before.jpg",
    after: "/showcase-night-after.jpg",
  },
  {
    id: "scenic",
    label: "Ultra HD",
    before: "/showcase-scenic-before.jpg",
    after: "/showcase-scenic-after.jpg",
  },
];

export const HeroShowcase: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [split, setSplit] = useState(48);
  const [dragging, setDragging] = useState(false);
  const userInteractedRef = useRef(false);

  const activeScene = DEMO_SCENES[sceneIdx];

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (userInteractedRef.current) return;
      const t = (now - start) / 1000;
      setSplit(50 + Math.sin(t * 0.85) * 24);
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
    <div className="space-y-4">
      {/* Glowing Studio Showcase Frame */}
      <div className="relative">
        <div className="absolute -inset-2 rounded-[36px] bg-gradient-to-tr from-[#4f46e5]/35 via-[#f43f5e]/30 to-[#fb923c]/35 blur-2xl opacity-80 pointer-events-none" />

        <div
          ref={cardRef}
          onPointerDown={(e) => {
            userInteractedRef.current = true;
            setDragging(true);
            updateFromClientX(e.clientX);
          }}
          className="relative w-full aspect-[4/3] rounded-[28px] overflow-hidden bg-[#0d101b] border border-white/15 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.65)] select-none touch-none cursor-ew-resize"
        >
          <img
            src={activeScene.after}
            alt={activeScene.label}
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          <div
            className="absolute inset-0 pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
          >
            <img
              src={activeScene.before}
              alt={`${activeScene.label} before`}
              draggable={false}
              className="w-full h-full object-cover"
            />
          </div>

          <div
            className="absolute top-0 bottom-0 w-[2px] bg-white shadow-[0_0_16px_rgba(0,0,0,0.75)] pointer-events-none"
            style={{ left: `${split}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-11 h-11 rounded-full bg-white text-[#0d101b] shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-center text-sm font-bold gap-0.5">
              <span>‹</span>
              <span>›</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Live Demo Switcher Thumbnails */}
      <div className="flex items-center justify-center gap-2.5">
        {DEMO_SCENES.map((scene, idx) => {
          const active = idx === sceneIdx;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => setSceneIdx(idx)}
              className={`flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full border transition cursor-pointer ${
                active
                  ? "bg-white text-[#0d101b] border-white shadow-lg"
                  : "bg-white/[0.06] hover:bg-white/[0.12] text-white/80 border-white/10"
              }`}
            >
              <img
                src={scene.after}
                alt={scene.label}
                className="w-7 h-7 rounded-full object-cover"
              />
              <span className="text-sm font-semibold">{scene.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
