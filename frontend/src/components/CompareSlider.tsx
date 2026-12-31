import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Eye,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { MediaType } from "../types";

interface CompareSliderProps {
  mediaType: MediaType;
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export const CompareSlider: React.FC<CompareSliderProps> = ({
  mediaType,
  beforeUrl,
  afterUrl,
  beforeLabel = "Before",
  afterLabel = "After",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const beforeVidRef = useRef<HTMLVideoElement>(null);
  const afterVidRef = useRef<HTMLVideoElement>(null);

  const [position, setPosition] = useState(50);
  const [dragMode, setDragMode] = useState<"none" | "slider" | "pan">("none");
  const [holdOriginal, setHoldOriginal] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panStartRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPosition(50);
  }, [beforeUrl, afterUrl]);

  const clampPan = useCallback((nextX: number, nextY: number, z: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || z <= 1) return { x: 0, y: 0 };
    const maxX = ((z - 1) * rect.width) / 2;
    const maxY = ((z - 1) * rect.height) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoom * 10) / 10));
      setZoom(clamped);
      setPan((prev) => clampPan(prev.x, prev.y, clamped));
    },
    [clampPan]
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const updatePosFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  useEffect(() => {
    if (dragMode === "none") return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      if (dragMode === "slider") {
        updatePosFromClientX(e.clientX);
      } else if (dragMode === "pan") {
        const dx = e.clientX - panStartRef.current.clientX;
        const dy = e.clientY - panStartRef.current.clientY;
        setPan(clampPan(panStartRef.current.panX + dx, panStartRef.current.panY + dy, zoom));
      }
    };
    const onUp = () => setDragMode("none");
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragMode, updatePosFromClientX, clampPan, zoom]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.4 : -0.4;
      setZoom((prev) => {
        const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round((prev + delta) * 10) / 10));
        setPan((p) => clampPan(p.x, p.y, next));
        return next;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [clampPan]);

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const dividerX = rect.left + (rect.width * position) / 100;
    const nearDivider = Math.abs(e.clientX - dividerX) <= 28;

    if (zoom > 1 && !nearDivider) {
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setDragMode("pan");
    } else {
      setDragMode("slider");
      updatePosFromClientX(e.clientX);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (zoom > 1) {
      resetView();
    } else {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const nextZ = 2.5;
        const offsetX = (rect.left + rect.width / 2 - e.clientX) * (nextZ - 1);
        const offsetY = (rect.top + rect.height / 2 - e.clientY) * (nextZ - 1);
        setZoom(nextZ);
        setPan(clampPan(offsetX, offsetY, nextZ));
      } else {
        applyZoom(2.5);
      }
    }
  };

  const syncVideos = useCallback((targetTime: number) => {
    if (beforeVidRef.current) beforeVidRef.current.currentTime = targetTime;
    if (afterVidRef.current) afterVidRef.current.currentTime = targetTime;
    setCurrentTime(targetTime);
  }, []);

  const togglePlay = useCallback(async () => {
    const bv = beforeVidRef.current;
    const av = afterVidRef.current;
    if (!bv || !av) return;
    if (playing) {
      bv.pause();
      av.pause();
      setPlaying(false);
    } else {
      bv.currentTime = av.currentTime;
      try {
        await Promise.all([av.play(), bv.play()]);
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  }, [playing]);

  const restartVideos = useCallback(() => {
    syncVideos(0);
  }, [syncVideos]);

  const handleTimeUpdate = () => {
    const av = afterVidRef.current;
    const bv = beforeVidRef.current;
    if (!av) return;
    setCurrentTime(av.currentTime);
    if (bv && Math.abs(bv.currentTime - av.currentTime) > 0.12) {
      bv.currentTime = av.currentTime;
    }
  };

  const activeSplit = holdOriginal ? 100 : position;
  const mediaTransform: React.CSSProperties = {
    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
    transformOrigin: "center center",
    transition: dragMode === "pan" ? "none" : "transform 120ms ease-out",
  };

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      <div
        ref={containerRef}
        onPointerDown={handleContainerPointerDown}
        onDoubleClick={handleDoubleClick}
        className={`relative w-full h-[56vh] sm:h-[64vh] min-h-[340px] max-h-[720px] rounded-2xl overflow-hidden studio-mat border border-[#e7e5e0] select-none touch-none ${
          zoom > 1
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-ew-resize"
        }`}
      >
        {/* AFTER (Enhanced) */}
        {mediaType === "photo" ? (
          <img
            src={afterUrl}
            alt="Enhanced result"
            draggable={false}
            style={mediaTransform}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none will-change-transform"
          />
        ) : (
          <video
            ref={afterVidRef}
            src={afterUrl}
            playsInline
            muted={muted}
            loop
            style={mediaTransform}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setPlaying(false)}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none will-change-transform"
          />
        )}

        {/* BEFORE (Original) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - activeSplit}% 0 0)` }}
        >
          {mediaType === "photo" ? (
            <img
              src={beforeUrl}
              alt="Original media"
              draggable={false}
              style={mediaTransform}
              className="w-full h-full object-contain will-change-transform"
            />
          ) : (
            <video
              ref={beforeVidRef}
              src={beforeUrl}
              playsInline
              muted
              loop
              style={mediaTransform}
              className="w-full h-full object-contain will-change-transform"
            />
          )}
        </div>

        {/* Hairline Pure White Split Divider */}
        {!holdOriginal && (
          <div
            className="absolute top-0 bottom-0 w-[1.5px] bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)] pointer-events-none"
            style={{ left: `${activeSplit}%` }}
          >
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragMode("slider");
                updatePosFromClientX(e.clientX);
              }}
              className="pointer-events-auto cursor-ew-resize absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white text-[#0d0d0d] shadow-[0_4px_18px_rgba(0,0,0,0.28)] flex items-center justify-center text-xs font-semibold gap-0.5 hover:scale-105 transition"
              title="Drag to compare"
            >
              <span>‹</span>
              <span>›</span>
            </div>
          </div>
        )}

        {/* Subtle Monospace Corner Labels */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md font-mono-tech text-[10px] uppercase tracking-[0.12em] text-white pointer-events-none">
          {beforeLabel}
        </div>
        {!holdOriginal && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-md font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#0d0d0d] font-medium shadow-xs pointer-events-none">
            {afterLabel}
          </div>
        )}

        {/* Bottom-Left Precision Zoom HUD */}
        <div className="absolute bottom-3 left-3 flex items-center gap-0.5 p-1 rounded-full bg-white/92 backdrop-blur-md border border-black/10 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
          <button
            type="button"
            disabled={zoom <= MIN_ZOOM}
            onClick={(e) => {
              e.stopPropagation();
              applyZoom(zoom - 0.5);
            }}
            className="w-7 h-7 rounded-full hover:bg-[#f2f1ed] disabled:opacity-30 text-[#0d0d0d] flex items-center justify-center transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (zoom < 2) applyZoom(2);
              else if (zoom < 3) applyZoom(3);
              else if (zoom < 4) applyZoom(4);
              else resetView();
            }}
            className="px-2 h-7 rounded-full hover:bg-[#f2f1ed] font-mono-tech text-[11px] font-medium text-[#0d0d0d] min-w-[38px] transition"
            title="Cycle zoom (1× / 2× / 3× / 4×)"
          >
            {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}×
          </button>

          <button
            type="button"
            disabled={zoom >= MAX_ZOOM}
            onClick={(e) => {
              e.stopPropagation();
              applyZoom(zoom + 0.5);
            }}
            className="w-7 h-7 rounded-full hover:bg-[#f2f1ed] disabled:opacity-30 text-[#0d0d0d] flex items-center justify-center transition"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          {zoom > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetView();
              }}
              className="px-2.5 h-7 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-[10px] font-medium text-white flex items-center gap-1 transition ml-0.5"
              title="Reset zoom"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">Fit</span>
            </button>
          )}
        </div>

        {/* Bottom-Right Hold Original Toggle */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            setHoldOriginal(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setHoldOriginal(false);
          }}
          onPointerLeave={() => setHoldOriginal(false)}
          onPointerCancel={() => setHoldOriginal(false)}
          className={`absolute bottom-3 right-3 flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium backdrop-blur-md border shadow-[0_4px_16px_rgba(0,0,0,0.12)] transition ${
            holdOriginal
              ? "bg-[#0d0d0d] text-white border-[#0d0d0d]"
              : "bg-white/92 text-[#0d0d0d] border-black/10 hover:bg-white"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{holdOriginal ? "Original" : "Hold: Original"}</span>
        </button>
      </div>

      {/* Minimal Video Scrubber */}
      {mediaType === "video" && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#f7f6f3] border border-[#eae9e5]">
          <button
            type="button"
            onClick={togglePlay}
            className="w-8 h-8 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-white flex items-center justify-center shrink-0 transition"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={restartVideos}
            className="w-7 h-7 rounded-full hover:bg-[#eae9e5] text-[#555555] flex items-center justify-center shrink-0 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-tech text-[11px] text-[#6b6b6b] w-10 text-right shrink-0">
            {formatSec(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={currentTime}
            onChange={(e) => syncVideos(parseFloat(e.target.value))}
            className="studio-slider flex-1"
          />
          <span className="font-mono-tech text-[11px] text-[#6b6b6b] w-10 shrink-0">
            {formatSec(duration)}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="w-7 h-7 rounded-full hover:bg-[#eae9e5] text-[#555555] flex items-center justify-center shrink-0 transition"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
};
