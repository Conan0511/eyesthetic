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
    <main className="max-w-5xl mx-auto px-4 sm:px-8 pt-4 pb-10">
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

      {/* Clean Studio Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium text-[#4a413b] hover:text-[#1e1916] hover:bg-[#eae2d6] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#fcfbf8] hover:bg-[#efe8dc] disabled:opacity-45 border border-[#e4ddd2] text-sm font-medium text-[#1e1916] transition"
          >
            <Upload className="w-4 h-4 text-[#c85a32]" />
            <span>New</span>
          </button>

          {isCompleted && activeJob?.output_url && (
            <a
              href={activeJob.output_url}
              download={downloadFilename}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#c85a32] hover:bg-[#b04822] text-[#fcfbf8] text-sm font-medium transition shadow-[0_10px_24px_-8px_rgba(200,90,50,0.55)]"
            >
              <Download className="w-4 h-4" />
              <span>Save</span>
            </a>
          )}
        </div>
      </div>

      {/* Main Espresso Darkroom Stage */}
      <div className="mb-5">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
          />
        ) : (
          <div className="relative w-full h-[60vh] sm:h-[68vh] min-h-[340px] max-h-[760px] rounded-[28px] overflow-hidden studio-mat border border-[#e4ddd2] shadow-[0_24px_60px_-20px_rgba(30,25,22,0.28)] flex items-center justify-center">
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
                <div className="absolute inset-0 bg-[#1e1916]/25 pointer-events-none" />
                <div className="scan-beam pointer-events-none" />
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3 px-5 py-2.5 rounded-full bg-[#1e1916]/90 backdrop-blur-md border border-[#d99b38]/30 text-[#fcfbf8] shadow-2xl">
                  <span className="w-2 h-2 rounded-full bg-[#d99b38] animate-pulse" />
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
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#fbeae5] border border-[#e5b8a8] text-sm text-[#7c2d12] mb-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#c85a32] shrink-0" />
            <span>{error || activeJob?.error}</span>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-4 py-1.5 rounded-full bg-[#c85a32] text-white text-xs font-medium shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* FLOATING ALABASTER STUDIO DOCK */}
      <div className="sticky bottom-4 z-20 flex flex-col items-center gap-3">
        {showAdvanced && (
          <div className="w-full max-w-xl rounded-3xl bg-[#fcfbf8]/98 backdrop-blur-xl border border-[#e4ddd2] shadow-[0_24px_55px_-18px_rgba(30,25,22,0.22)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#1e1916]">Adjust</span>
              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="p-1.5 rounded-full hover:bg-[#efe8dc] text-[#5c524b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-[#5c524b]">Size</span>
              {mediaType === "photo" ? (
                <div className="inline-flex p-1 rounded-full bg-[#f0e9de]">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("scale", undefined)}
                    className={`px-3.5 py-1 rounded-full text-xs font-medium transition ${
                      settings.scale === undefined
                        ? "bg-[#1e1916] text-[#fcfbf8]"
                        : "text-[#5c524b]"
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
                      className={`px-3.5 py-1 rounded-full text-xs font-medium transition ${
                        settings.scale === sc
                          ? "bg-[#1e1916] text-[#fcfbf8]"
                          : "text-[#5c524b]"
                      }`}
                    >
                      {sc}×
                    </button>
                  ))}
                </div>
              ) : (
                <div className="inline-flex p-1 rounded-full bg-[#f0e9de]">
                  {(["original", "1080p", "2k", "4k"] as VideoResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("resolution", res)}
                      className={`px-3 py-1 rounded-full text-xs font-medium uppercase transition ${
                        (settings.resolution ?? "1080p") === res
                          ? "bg-[#1e1916] text-[#fcfbf8]"
                          : "text-[#5c524b]"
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
                    <span className="text-[#5c524b]">{sl.label}</span>
                    <span className="text-[#8a7d72]">{settings[sl.key]}</span>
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

            <div className="flex items-center justify-between pt-2 border-t border-[#ede6da]">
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
                className="inline-flex items-center gap-1.5 text-xs text-[#7a6f66] hover:text-[#1e1916]"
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
                      settings.fps_boost
                        ? "bg-[#1e1916] text-[#fcfbf8]"
                        : "bg-[#f0e9de] text-[#5c524b]"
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
                      settings.use_cloud_ai
                        ? "bg-[#1e1916] text-[#fcfbf8]"
                        : "bg-[#f0e9de] text-[#5c524b]"
                    }`}
                  >
                    Cloud GPU
                  </button>
                )}
                {!hasCloudToken && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-3 py-1.5 rounded-full bg-[#f0e9de] text-xs font-medium text-[#5c524b] hover:text-[#1e1916]"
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
                  className="px-5 py-1.5 rounded-full bg-[#c85a32] hover:bg-[#b04822] text-[#fcfbf8] text-xs font-medium transition"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Warm Floating Pill Dock */}
        <div className="w-full max-w-2xl rounded-3xl sm:rounded-full bg-[#fcfbf8]/95 backdrop-blur-xl border border-[#e4ddd2] shadow-[0_16px_42px_-14px_rgba(30,25,22,0.18)] px-3 py-2.5 sm:px-4 sm:py-2 flex flex-col sm:flex-row sm:items-center gap-3">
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
                      ? "bg-[#1e1916] text-[#fcfbf8] shadow-xs"
                      : "text-[#6a5f56] hover:text-[#1e1916] hover:bg-[#f0e9de]"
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#c85a32] hover:bg-[#b04822] text-[#fcfbf8] text-sm font-medium shrink-0 transition"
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
                  ? "bg-[#1e1916] text-[#fcfbf8]"
                  : "text-[#5c524b] hover:bg-[#f0e9de]"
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
