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
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export const CompareSlider: React.FC<CompareSliderProps> = ({
  mediaType,
  beforeUrl,
  afterUrl,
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

  return (
    <div className="flex flex-col gap-3 w-full">
      <div
        ref={containerRef}
        onPointerDown={handleContainerPointerDown}
        onDoubleClick={handleDoubleClick}
        className={`relative w-full h-[60vh] sm:h-[68vh] min-h-[340px] max-h-[760px] rounded-[28px] overflow-hidden studio-mat border border-[#e4ddd2] shadow-[0_24px_60px_-20px_rgba(30,25,22,0.28)] select-none touch-none ${
          zoom > 1
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-ew-resize"
        }`}
      >
        {mediaType === "photo" ? (
          <img
            src={afterUrl}
            alt="Enhanced"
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

        <div
          className="absolute inset-0 pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - activeSplit}% 0 0)` }}
        >
          {mediaType === "photo" ? (
            <img
              src={beforeUrl}
              alt="Original"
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

        {!holdOriginal && (
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-[#fcfbf8] shadow-[0_0_14px_rgba(0,0,0,0.5)] pointer-events-none"
            style={{ left: `${activeSplit}%` }}
          >
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragMode("slider");
                updatePosFromClientX(e.clientX);
              }}
              className="pointer-events-auto cursor-ew-resize absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#fcfbf8] text-[#c85a32] shadow-[0_6px_20px_rgba(0,0,0,0.35)] flex items-center justify-center text-sm font-bold gap-0.5 hover:scale-105 transition"
            >
              <span>‹</span>
              <span>›</span>
            </div>
          </div>
        )}

        {/* Warm Cream Zoom Controls */}
        <div className="absolute bottom-4 left-4 flex items-center gap-1 p-1 rounded-full bg-[#fcfbf8]/92 backdrop-blur-md border border-[#e4ddd2] shadow-lg">
          <button
            type="button"
            disabled={zoom <= MIN_ZOOM}
            onClick={(e) => {
              e.stopPropagation();
              applyZoom(zoom - 0.5);
            }}
            className="w-8 h-8 rounded-full hover:bg-[#efe8dc] disabled:opacity-30 text-[#1e1916] flex items-center justify-center transition"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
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
            className="px-2 h-8 rounded-full hover:bg-[#efe8dc] text-xs font-semibold text-[#1e1916] min-w-[38px] transition"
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
            className="w-8 h-8 rounded-full hover:bg-[#efe8dc] disabled:opacity-30 text-[#1e1916] flex items-center justify-center transition"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {zoom > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetView();
              }}
              className="w-8 h-8 rounded-full bg-[#c85a32] text-[#fcfbf8] flex items-center justify-center transition"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Hold Original Eye Button */}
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
          className={`absolute bottom-4 right-4 w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border shadow-lg transition ${
            holdOriginal
              ? "bg-[#c85a32] text-[#fcfbf8] border-[#c85a32]"
              : "bg-[#fcfbf8]/92 text-[#1e1916] border-[#e4ddd2] hover:bg-[#fcfbf8]"
          }`}
          title="Hold to view original"
        >
          <Eye className="w-4 h-4" />
        </button>
      </div>

      {mediaType === "video" && (
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#fcfbf8] border border-[#e4ddd2]">
          <button
            type="button"
            onClick={togglePlay}
            className="w-9 h-9 rounded-full bg-[#c85a32] hover:bg-[#b04822] text-[#fcfbf8] flex items-center justify-center shrink-0 transition"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => syncVideos(0)}
            className="w-8 h-8 rounded-full hover:bg-[#efe8dc] text-[#5c524b] flex items-center justify-center shrink-0 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.05}
            value={currentTime}
            onChange={(e) => syncVideos(parseFloat(e.target.value))}
            className="studio-slider flex-1"
          />
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="w-8 h-8 rounded-full hover:bg-[#efe8dc] text-[#5c524b] flex items-center justify-center shrink-0 transition"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
};
