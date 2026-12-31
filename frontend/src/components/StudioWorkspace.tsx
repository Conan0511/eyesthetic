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
  { id: "portrait", label: "Portrait" },
  { id: "night", label: "Night" },
  { id: "old_restore", label: "Old Photo" },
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
    <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-2 pb-10">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onChangeFile(picked);
          e.target.value = "";
        }}
      />

      {/* Simple Top Bar: Back on left, Upload + Save on right */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium text-[#333333] hover:bg-[#f3f2ef] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#f3f2ef] hover:bg-[#e8e7e3] disabled:opacity-45 text-sm font-medium text-[#0d0d0d] transition"
          >
            <Upload className="w-4 h-4" />
            <span>New</span>
          </button>

          {isCompleted && activeJob?.output_url && (
            <a
              href={activeJob.output_url}
              download={downloadFilename}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-white text-sm font-medium transition shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Save</span>
            </a>
          )}
        </div>
      </div>

      {/* Main Photo / Video Stage */}
      <div className="mb-5">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
          />
        ) : (
          <div className="relative w-full h-[60vh] sm:h-[68vh] min-h-[340px] max-h-[760px] rounded-3xl overflow-hidden studio-mat flex items-center justify-center">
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
                <div className="absolute inset-0 bg-black/15 pointer-events-none" />
                <div className="scan-beam pointer-events-none" />
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#0d0d0d]/90 backdrop-blur-md text-white shadow-xl">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-sm font-medium">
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
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-red-50 text-sm text-red-900 mb-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error || activeJob?.error}</span>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-4 py-1.5 rounded-full bg-red-600 text-white text-xs font-medium shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* SIMPLE FLOATING BOTTOM DOCK */}
      <div className="sticky bottom-4 z-20 flex flex-col items-center gap-3">
        {showAdvanced && (
          <div className="w-full max-w-xl rounded-3xl bg-white/95 backdrop-blur-xl border border-[#e7e5e0] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#0d0d0d]">Adjust</span>
              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="p-1.5 rounded-full hover:bg-[#f3f2ef] text-[#555555]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-[#555555]">Size</span>
              {mediaType === "photo" ? (
                <div className="inline-flex p-1 rounded-full bg-[#f3f2ef]">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("scale", undefined)}
                    className={`px-3.5 py-1 rounded-full text-xs font-medium ${
                      settings.scale === undefined ? "bg-[#0d0d0d] text-white" : "text-[#555555]"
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
                      className={`px-3.5 py-1 rounded-full text-xs font-medium ${
                        settings.scale === sc ? "bg-[#0d0d0d] text-white" : "text-[#555555]"
                      }`}
                    >
                      {sc}×
                    </button>
                  ))}
                </div>
              ) : (
                <div className="inline-flex p-1 rounded-full bg-[#f3f2ef]">
                  {(["original", "1080p", "2k", "4k"] as VideoResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("resolution", res)}
                      className={`px-3 py-1 rounded-full text-xs font-medium uppercase ${
                        (settings.resolution ?? "1080p") === res
                          ? "bg-[#0d0d0d] text-white"
                          : "text-[#555555]"
                      }`}
                    >
                      {res === "original" ? "Same" : res}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { key: "sharpness" as const, label: "Sharpness", min: -50, max: 100 },
                { key: "denoise" as const, label: "Denoise", min: 0, max: 100 },
                { key: "brightness" as const, label: "Brightness", min: -50, max: 50 },
                { key: "vibrance" as const, label: "Color", min: -50, max: 100 },
              ].map((sl) => (
                <div key={sl.key}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#555555]">{sl.label}</span>
                    <span className="text-[#8a8a8a]">{settings[sl.key]}</span>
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

            <div className="flex items-center justify-between pt-2 border-t border-[#f0efec]">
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
                className="inline-flex items-center gap-1.5 text-xs text-[#666666] hover:text-[#0d0d0d]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>

              <div className="flex items-center gap-2">
                {mediaType === "video" && (
                  <button
                    type="button"
                    onClick={() => update("fps_boost", !settings.fps_boost)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                      settings.fps_boost ? "bg-[#0d0d0d] text-white" : "bg-[#f3f2ef] text-[#555555]"
                    }`}
                  >
                    60fps
                  </button>
                )}
                {hasCloudToken && capabilities && (
                  <button
                    type="button"
                    onClick={() => update("use_cloud_ai", !settings.use_cloud_ai)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                      settings.use_cloud_ai ? "bg-[#0d0d0d] text-white" : "bg-[#f3f2ef] text-[#555555]"
                    }`}
                  >
                    Cloud GPU
                  </button>
                )}
                {!hasCloudToken && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-3 py-1.5 rounded-full bg-[#f3f2ef] text-xs font-medium text-[#555555] hover:text-[#0d0d0d]"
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
                  className="px-5 py-1.5 rounded-full bg-[#0d0d0d] text-white text-xs font-medium"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clean Floating Pill Dock — Big, Comfortable Text */}
        <div className="w-full max-w-2xl rounded-3xl sm:rounded-full bg-white/95 backdrop-blur-xl border border-[#e7e5e0] shadow-[0_14px_40px_-14px_rgba(0,0,0,0.16)] px-3 py-2.5 sm:px-4 sm:py-2 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {SIMPLE_PRESETS.map((p) => {
              const active = settings.mode === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleQuickPresetClick(p.id)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-45 ${
                    active
                      ? "bg-[#0d0d0d] text-white"
                      : "text-[#555555] hover:text-[#0d0d0d] hover:bg-[#f3f2ef]"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0d0d0d] text-white text-sm font-medium shrink-0"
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
                  ? "bg-[#0d0d0d] text-white"
                  : "text-[#444444] hover:bg-[#f3f2ef]"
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
