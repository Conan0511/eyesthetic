import React, { useCallback, useEffect, useRef, useState } from "react";
import { Eye, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import type { MediaType } from "../types";

interface CompareSliderProps {
  mediaType: MediaType;
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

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
  const [dragging, setDragging] = useState(false);
  const [holdOriginal, setHoldOriginal] = useState(false);

  // Video playback controls
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const updatePosFromClientX = useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      updatePosFromClientX(e.clientX);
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
  }, [dragging, updatePosFromClientX]);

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

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          // Ignore clicks on buttons
          if ((e.target as HTMLElement).closest("button")) return;
          setDragging(true);
          updatePosFromClientX(e.clientX);
        }}
        className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[68vh] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/90 select-none touch-none cursor-ew-resize checker-bg shadow-2xl"
      >
        {/* AFTER (Enhanced) full layer underneath */}
        {mediaType === "photo" ? (
          <img
            src={afterUrl}
            alt="Enhanced result"
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <video
            ref={afterVidRef}
            src={afterUrl}
            playsInline
            muted={muted}
            loop
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setPlaying(false)}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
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
              className="w-full h-full object-contain"
            />
          ) : (
            <video
              ref={beforeVidRef}
              src={beforeUrl}
              playsInline
              muted
              loop
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {/* Vertical divider line & glowing drag handle */}
        {!holdOriginal && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.9)] pointer-events-none"
            style={{ left: `${activeSplit}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-zinc-950/90 border-2 border-white flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.65)]">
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
              : "bg-zinc-950/80 text-zinc-200 border-white/15 hover:bg-zinc-900"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{holdOriginal ? "Viewing Original" : "Hold: Original"}</span>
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
