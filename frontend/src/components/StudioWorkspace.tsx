import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from "lucide-react";
import type {
  Capabilities,
  EnhanceJob,
  EnhancementModeId,
  EnhancementSettings,
  MediaType,
  PhotoScale,
  VideoResolution,
} from "../types";
import { CompareSlider } from "./CompareSlider";

interface StudioWorkspaceProps {
  capabilities: Capabilities | null;
  file: File | null;
  previewUrl: string | null;
  mediaType: MediaType;
  settings: EnhancementSettings;
  activeJob: EnhanceJob | null;
  isSubmitting: boolean;
  error: string | null;
  hasCloudToken: boolean;
  onChangeSettings: (next: EnhancementSettings) => void;
  onChangeFile: (file: File) => void;
  onRunEnhance: (overrideSettings?: EnhancementSettings) => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const SIMPLE_PRESETS: Array<{ id: EnhancementModeId; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "dped", label: "DSLR" },
  { id: "portrait", label: "Portrait" },
  { id: "night", label: "Night" },
  { id: "color", label: "Vivid" },
];

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
  capabilities,
  file,
  previewUrl,
  mediaType,
  settings,
  activeJob,
  isSubmitting,
  error,
  hasCloudToken,
  onChangeSettings,
  onChangeFile,
  onRunEnhance,
  onBackHome,
  onOpenSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isRunning =
    isSubmitting || activeJob?.status === "queued" || activeJob?.status === "processing";
  const isCompleted = activeJob?.status === "completed" && Boolean(activeJob.output_url);

  const displayName = file?.name || activeJob?.original_filename || "file";
  const beforeUrl = activeJob?.input_url || previewUrl || "";

  const hasPendingEdits = useMemo(() => {
    if (!activeJob || !isCompleted) return false;
    const prev = activeJob.settings;
    return (
      prev.strength !== settings.strength ||
      prev.scale !== settings.scale ||
      prev.resolution !== settings.resolution ||
      prev.use_ai_upscale !== settings.use_ai_upscale ||
      prev.dped_variant !== settings.dped_variant ||
      prev.fps_boost !== settings.fps_boost ||
      prev.use_cloud_ai !== settings.use_cloud_ai ||
      prev.sharpness !== settings.sharpness ||
      prev.denoise !== settings.denoise ||
      prev.brightness !== settings.brightness ||
      prev.vibrance !== settings.vibrance
    );
  }, [activeJob, isCompleted, settings]);

  const update = <K extends keyof EnhancementSettings>(key: K, val: EnhancementSettings[K]) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  const handleQuickPresetClick = (presetId: EnhancementModeId) => {
    if (isRunning) return;
    const nextSettings: EnhancementSettings = { ...settings, mode: presetId };
    onChangeSettings(nextSettings);
    onRunEnhance(nextSettings);
  };

  const downloadFilename = `eyesthetic_${displayName.replace(/\.[^.]+$/, "")}${
    mediaType === "video" ? ".mp4" : activeJob?.output_url?.endsWith(".png") ? ".png" : ".jpg"
  }`;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-4 pb-10">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onChangeFile(picked);
          e.target.value = "";
        }}
      />

      {/* Clean Top Studio Bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-sm font-medium text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-45 border border-white/12 text-sm font-medium text-white transition"
          >
            <Upload className="w-4 h-4 text-[#fb923c]" />
            <span>New</span>
          </button>

          {isCompleted && activeJob?.output_url && (
            <a
              href={activeJob.output_url}
              download={downloadFilename}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full coral-btn text-white text-sm font-semibold transition"
            >
              <Download className="w-4 h-4" />
              <span>Save</span>
            </a>
          )}
        </div>
      </div>

      {/* Main Cinema Stage */}
      <div className="mb-5">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
          />
        ) : (
          <div className="relative w-full h-[60vh] sm:h-[68vh] min-h-[340px] max-h-[760px] rounded-[28px] overflow-hidden studio-mat border border-white/12 shadow-[0_28px_70px_-18px_rgba(0,0,0,0.7)] flex items-center justify-center">
            {beforeUrl ? (
              mediaType === "photo" ? (
                <img src={beforeUrl} alt="Preview" className="w-full h-full object-contain" />
              ) : (
                <video
                  src={beforeUrl}
                  controls={!isRunning}
                  playsInline
                  className="w-full h-full object-contain"
                />
              )
            ) : null}

            {isRunning && (
              <>
                <div className="absolute inset-0 bg-[#090b12]/30 pointer-events-none" />
                <div className="scan-beam pointer-events-none" />
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#0d101b]/90 backdrop-blur-md border border-[#fb7185]/35 text-white shadow-2xl">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e] animate-pulse" />
                  <span className="text-sm font-semibold">
                    Enhancing {activeJob?.progress || 0}%
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Error Bar */}
      {(error || activeJob?.status === "failed") && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-sm text-rose-100 mb-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error || activeJob?.error}</span>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-4 py-1.5 rounded-full coral-btn text-white text-xs font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* FLOATING CINEMA GLASS DOCK */}
      <div className="sticky bottom-4 z-20 flex flex-col items-center gap-3">
        {showAdvanced && (
          <div className="w-full max-w-xl rounded-3xl cinema-glass shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Adjust</span>
              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-white/75">Size</span>
              {mediaType === "photo" ? (
                <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("scale", undefined)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                      settings.scale === undefined ? "bg-white text-[#0d101b]" : "text-white/70"
                    }`}
                  >
                    Auto
                  </button>
                  {([1, 2, 4] as PhotoScale[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("scale", sc)}
                      className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                        settings.scale === sc ? "bg-white text-[#0d101b]" : "text-white/70"
                      }`}
                    >
                      {sc}×
                    </button>
                  ))}
                </div>
              ) : (
                <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
                  {(["original", "1080p", "2k", "4k"] as VideoResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("resolution", res)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold uppercase transition ${
                        (settings.resolution ?? "1080p") === res
                          ? "bg-white text-[#0d101b]"
                          : "text-white/70"
                      }`}
                    >
                      {res === "original" ? "Same" : res}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {mediaType === "photo" && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-white/75">DPED Style</span>
                <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("dped_variant", "sony")}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                      (settings.dped_variant ?? "sony") === "sony"
                        ? "bg-white text-[#0d101b]"
                        : "text-white/70"
                    }`}
                  >
                    Balanced
                  </button>
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("dped_variant", "iphone")}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition ${
                      settings.dped_variant === "iphone"
                        ? "bg-white text-[#0d101b]"
                        : "text-white/70"
                    }`}
                  >
                    Bright
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {[
                { key: "sharpness" as const, label: "Sharpness", min: -50, max: 100 },
                { key: "denoise" as const, label: "Denoise", min: 0, max: 100 },
                { key: "brightness" as const, label: "Brightness", min: -50, max: 50 },
                { key: "vibrance" as const, label: "Color", min: -50, max: 100 },
              ].map((sl) => (
                <div key={sl.key}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-white/75">{sl.label}</span>
                    <span className="text-white/50">{settings[sl.key]}</span>
                  </div>
                  <input
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    step={5}
                    disabled={isRunning}
                    value={settings[sl.key]}
                    onDoubleClick={() => update(sl.key, 0)}
                    onChange={(e) => update(sl.key, parseInt(e.target.value, 10))}
                    className="studio-slider w-full"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({
                    ...settings,
                    sharpness: 0,
                    denoise: 0,
                    brightness: 0,
                    vibrance: 0,
                  })
                }
                className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>

              <div className="flex items-center gap-2">
                {mediaType === "video" && (
                  <button
                    type="button"
                    onClick={() => update("fps_boost", !settings.fps_boost)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                      settings.fps_boost
                        ? "bg-white text-[#0d101b]"
                        : "bg-white/10 text-white/75"
                    }`}
                  >
                    60fps
                  </button>
                )}
                {hasCloudToken && capabilities && (
                  <button
                    type="button"
                    onClick={() => update("use_cloud_ai", !settings.use_cloud_ai)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                      settings.use_cloud_ai
                        ? "bg-white text-[#0d101b]"
                        : "bg-white/10 text-white/75"
                    }`}
                  >
                    Cloud GPU
                  </button>
                )}
                {!hasCloudToken && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-3 py-1.5 rounded-full bg-white/10 text-xs font-medium text-white/75 hover:text-white"
                  >
                    iPhone
                  </button>
                )}
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => {
                    setShowAdvanced(false);
                    onRunEnhance();
                  }}
                  className="px-5 py-1.5 rounded-full coral-btn text-white text-xs font-semibold"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Primary Floating Dock */}
        <div className="w-full max-w-2xl rounded-3xl sm:rounded-full cinema-glass shadow-[0_18px_50px_-14px_rgba(0,0,0,0.75)] px-3 py-2.5 sm:px-4 sm:py-2 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {SIMPLE_PRESETS.map((p) => {
              const active = settings.mode === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleQuickPresetClick(p.id)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-45 ${
                    active
                      ? "bg-white text-[#0d101b] shadow-sm"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 flex-1">
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              disabled={isRunning}
              value={settings.strength}
              onDoubleClick={() => update("strength", 85)}
              onChange={(e) => update("strength", parseInt(e.target.value, 10))}
              className="studio-slider flex-1"
              title="Strength"
            />

            {(hasPendingEdits || (!isCompleted && !isRunning)) && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onRunEnhance()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full coral-btn text-white text-sm font-semibold shrink-0 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Apply</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`p-2.5 rounded-full transition shrink-0 ${
                showAdvanced
                  ? "bg-white text-[#0d101b]"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
              title="Adjust"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
