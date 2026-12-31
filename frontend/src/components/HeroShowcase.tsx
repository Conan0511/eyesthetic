import React, { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

/**
 * Interactive Wink.ai-style live Before / After preview card on the homepage.
 * Uses a crisp, richly detailed architectural/editorial vector scene rendered cleanly
 * on the Enhanced side vs. soft-blurred, noisy, faded on the Before side so visitors
 * can drag the divider immediately on first load.
 */
export const HeroShowcase: React.FC = () => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(46);
  const [dragging, setDragging] = useState(false);
  const userInteractedRef = useRef(false);

  // Gentle Wink-style breathing sweep before user drags it
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const animate = (now: number) => {
      if (userInteractedRef.current) return;
      const t = (now - start) / 1000;
      const wave = 50 + Math.sin(t * 0.9) * 24;
      setSplit(wave);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, []);

  const updateFromClientX = useCallback((clientX: number) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(8, Math.min(92, pct)));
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

  const SceneArtwork = ({ degraded }: { degraded: boolean }) => (
    <svg
      viewBox="0 0 640 480"
      className={`w-full h-full object-cover select-none pointer-events-none ${
        degraded ? "blur-[3.5px] saturate-[0.55] contrast-[0.82] brightness-[0.86] scale-[1.03]" : ""
      }`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`sky-${degraded}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1e1b4b" />
          <stop offset="48%" stopColor="#4338ca" />
          <stop offset="82%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
        <radialGradient id={`sun-${degraded}`} cx="68%" cy="56%" r="36%">
          <stop offset="0%" stopColor="#fff7ed" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#fdba74" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`water-${degraded}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#312e81" />
          <stop offset="50%" stopColor="#1e1b4b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      {/* Twilight Sky */}
      <rect width="640" height="480" fill={`url(#sky-${degraded})`} />
      <rect width="640" height="330" fill={`url(#sun-${degraded})`} />

      {/* Crisp Clouds */}
      <path
        d="M-20 125 Q90 95 190 120 T410 112 T660 132 L660 175 L-20 175 Z"
        fill="#ffffff"
        opacity="0.16"
      />
      <path
        d="M120 185 Q240 155 370 178 T640 170 L640 212 L120 212 Z"
        fill="#fed7aa"
        opacity="0.22"
      />

      {/* Distant Mountain Ridge */}
      <path
        d="M0 305 L110 232 L215 275 L345 205 L475 268 L585 220 L640 250 L640 330 L0 330 Z"
        fill="#1e1b4b"
        opacity="0.65"
      />

      {/* Sharp Architectural City Skyline */}
      <g fill="#0f172a">
        <rect x="34" y="218" width="66" height="118" rx="3" />
        <rect x="112" y="170" width="76" height="166" rx="3" />
        <rect x="200" y="232" width="58" height="104" rx="3" />
        <rect x="448" y="188" width="84" height="148" rx="3" />
        <rect x="544" y="226" width="64" height="110" rx="3" />
      </g>

      {/* Glowing Crisp Building Windows */}
      <g fill="#fef08a" opacity="0.92">
        {[184, 204, 224, 244, 264, 284].map((y) => (
          <React.Fragment key={y}>
            <rect x="124" y={y} width="10" height="11" rx="1.5" />
            <rect x="144" y={y} width="10" height="11" rx="1.5" opacity={y % 40 === 4 ? 0.35 : 0.95} />
            <rect x="164" y={y} width="10" height="11" rx="1.5" />
          </React.Fragment>
        ))}
        {[204, 224, 244, 264, 284].map((y) => (
          <React.Fragment key={`r-${y}`}>
            <rect x="462" y={y} width="11" height="11" rx="1.5" />
            <rect x="484" y={y} width="11" height="11" rx="1.5" />
            <rect x="506" y={y} width="11" height="11" rx="1.5" opacity={y === 244 ? 0.3 : 0.95} />
          </React.Fragment>
        ))}
        {[236, 256, 276, 296].map((y) => (
          <React.Fragment key={`l-${y}`}>
            <rect x="48" y={y} width="11" height="10" rx="1.5" />
            <rect x="72" y={y} width="11" height="10" rx="1.5" />
          </React.Fragment>
        ))}
      </g>

      {/* Crisp Bridge Span + Fine Cables */}
      <path d="M235 322 Q345 245 455 322" fill="none" stroke="#e0e7ff" strokeWidth="3.5" />
      <line x1="345" y1="228" x2="345" y2="335" stroke="#ffffff" strokeWidth="4" />
      {[275, 295, 315, 375, 395, 415].map((x) => (
        <line key={x} x1="345" y1="240" x2={x} y2="322" stroke="#c7d2fe" strokeWidth="1.2" opacity="0.85" />
      ))}

      {/* Crisp Water Reflection */}
      <rect x="0" y="330" width="640" height="150" fill={`url(#water-${degraded})`} />
      <g opacity="0.45">
        <rect x="122" y="348" width="54" height="4" rx="2" fill="#fde047" />
        <rect x="130" y="364" width="38" height="3.5" rx="2" fill="#fde047" />
        <rect x="310" y="346" width="130" height="5" rx="2.5" fill="#fb923c" />
        <rect x="332" y="364" width="90" height="4" rx="2" fill="#fdba74" />
        <rect x="464" y="352" width="58" height="4" rx="2" fill="#fde047" />
        <rect x="476" y="370" width="34" height="3" rx="1.5" fill="#fde047" />
      </g>

      {/* Sharp Sign Detail to show crisp text preservation */}
      <g transform="translate(215, 396)">
        <rect width="210" height="44" rx="12" fill="#0f172a" fillOpacity="0.72" stroke="#ffffff" strokeOpacity="0.25" />
        <text
          x="105"
          y="27"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="14"
          fontWeight="700"
          letterSpacing="2.4"
          fontFamily="Plus Jakarta Sans, Inter, sans-serif"
        >
          EYESTHETIC HD
        </text>
      </g>
    </svg>
  );

  return (
    <div className="relative">
      {/* Subtle Pastel Aura Behind Showcase Card */}
      <div className="absolute -inset-3 rounded-[34px] bg-gradient-to-br from-indigo-400/20 via-fuchsia-300/15 to-sky-400/20 blur-2xl pointer-events-none" />

      <div
        ref={cardRef}
        onPointerDown={(e) => {
          userInteractedRef.current = true;
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        className="relative w-full aspect-[4/3] rounded-[28px] overflow-hidden bg-slate-900 border border-white/80 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.22)] select-none touch-none cursor-ew-resize"
      >
        {/* AFTER (Crystal Clear) */}
        <div className="absolute inset-0">
          <SceneArtwork degraded={false} />
        </div>

        {/* BEFORE (Blurry & Dull) clipped to split */}
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <SceneArtwork degraded={true} />
        </div>

        {/* Divider Line & Pearl Handle */}
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-white/95 shadow-[0_0_16px_rgba(15,23,42,0.45)] pointer-events-none"
          style={{ left: `${split}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white text-slate-900 border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.28)] flex items-center justify-center font-bold text-xs gap-0.5">
            <span>‹</span>
            <span>›</span>
          </div>
        </div>

        {/* Clean Corner Pills */}
        <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-slate-950/55 backdrop-blur-md text-[11px] font-medium text-white/90 border border-white/15 pointer-events-none">
          Original · Soft
        </div>
        <div className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-semibold text-indigo-700 shadow-sm pointer-events-none">
          <Sparkles className="w-3 h-3 text-indigo-500" />
          <span>Enhanced HD</span>
        </div>

        {/* Bottom Caption Pill */}
        <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-md border border-white/70 text-[11px] font-medium text-slate-700 shadow-sm pointer-events-none whitespace-nowrap">
          Drag slider to preview clarity
        </div>
      </div>
    </div>
  );
};
