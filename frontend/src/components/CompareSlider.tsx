import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Eye,
  Maximize2,
  Move,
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
  beforeLabel = "Original",
  afterLabel = "Enhanced",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const beforeVidRef = useRef<HTMLVideoElement>(null);
  const afterVidRef = useRef<HTMLVideoElement>(null);

  const [position, setPosition] = useState(50);
  const [dragMode, setDragMode] = useState<"none" | "slider" | "pan">("none");
  const [holdOriginal, setHoldOriginal] = useState(false);

  // Zoom & Pan state (for close inspection of photos & paused video frames)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panStartRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  // Video playback controls
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Reset zoom/pan when media changes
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

  // Mouse wheel zoom over viewer (non-passive so page doesn't jump while zooming)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // Only hijack scroll if cursor is inside viewer and user is zooming (or already zoomed)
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

    // When zoomed in, grabbing the divider moves the split; grabbing anywhere else pans the photo!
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
        // Center zoom roughly toward where the user double-clicked
        const offsetX = (rect.left + rect.width / 2 - e.clientX) * (nextZ - 1);
        const offsetY = (rect.top + rect.height / 2 - e.clientY) * (nextZ - 1);
        setZoom(nextZ);
        setPan(clampPan(offsetX, offsetY, nextZ));
      } else {
        applyZoom(2.5);
      }
    }
  };

  // Keep both videos synced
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
        className={`relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[68vh] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/90 select-none touch-none checker-bg shadow-2xl ${
          zoom > 1
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-ew-resize"
        }`}
      >
        {/* AFTER (Enhanced) full layer underneath */}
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

        {/* BEFORE (Original) clipped from left to activeSplit% */}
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

        {/* Vertical divider line & glowing drag handle */}
        {!holdOriginal && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.9)] pointer-events-none"
            style={{ left: `${activeSplit}%` }}
          >
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                setDragMode("slider");
                updatePosFromClientX(e.clientX);
              }}
              className="pointer-events-auto cursor-ew-resize absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-zinc-950/90 border-2 border-white flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.65)]"
              title="Drag to compare Before / After"
            >
              <div className="flex items-center gap-0.5 text-white text-xs font-bold">
                <span>‹</span>
                <span>›</span>
              </div>
            </div>
          </div>
        )}

        {/* Corner Labels */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-zinc-950/75 backdrop-blur-md border border-white/10 text-[11px] font-medium tracking-wide text-zinc-200 pointer-events-none">
          {beforeLabel}
        </div>
        {!holdOriginal && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-violet-600/80 backdrop-blur-md border border-violet-300/30 text-[11px] font-semibold tracking-wide text-white pointer-events-none">
            {afterLabel}
          </div>
        )}

        {/* Subtle Pan Hint when Zoomed In */}
        {zoom > 1 && (
          <div className="hidden sm:flex items-center gap-1.5 absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-zinc-950/80 backdrop-blur-md border border-white/10 text-[10px] text-zinc-300 pointer-events-none">
            <Move className="w-3 h-3 text-cyan-300" />
            <span>Drag image to pan · Drag center handle to compare</span>
          </div>
        )}

        {/* Bottom-Left Floating Zoom Toolbar */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1 p-1 rounded-full bg-zinc-950/85 backdrop-blur-md border border-white/15 shadow-lg">
          <button
            type="button"
            disabled={zoom <= MIN_ZOOM}
            onClick={(e) => {
              e.stopPropagation();
              applyZoom(zoom - 0.5);
            }}
            className="w-7 h-7 rounded-full hover:bg-zinc-800 disabled:opacity-35 text-zinc-200 flex items-center justify-center transition"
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
            className="px-2 h-7 rounded-full hover:bg-zinc-800 text-[11px] font-mono font-semibold text-white min-w-[42px] transition"
            title="Click to cycle zoom (1× / 2× / 3× / 4×)"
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
            className="w-7 h-7 rounded-full hover:bg-zinc-800 disabled:opacity-35 text-zinc-200 flex items-center justify-center transition"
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
              className="px-2 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-zinc-200 flex items-center gap-1 transition"
              title="Reset Zoom"
            >
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">Fit</span>
            </button>
          )}
        </div>

        {/* Wink-style Hold to View Original Button */}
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
          className={`absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium backdrop-blur-md border transition ${
            holdOriginal
              ? "bg-white text-zinc-950 border-white"
              : "bg-zinc-950/85 text-zinc-200 border-white/15 hover:bg-zinc-900"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{holdOriginal ? "Original" : "Hold: Original"}</span>
        </button>
      </div>

      {/* Synchronized Video Playback Bar */}
      {mediaType === "video" && (
        <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800">
          <button
            type="button"
            onClick={togglePlay}
            className="w-9 h-9 rounded-lg bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center shrink-0 transition"
            title={playing ? "Pause" : "Play Both Videos Synced"}
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={restartVideos}
            className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center shrink-0 transition"
            title="Restart"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono text-zinc-400 w-10 text-right shrink-0">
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
          <span className="text-xs font-mono text-zinc-400 w-10 shrink-0">
            {formatSec(duration)}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 flex items-center justify-center shrink-0 transition"
            title={muted ? "Unmute" : "Mute"}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
};
