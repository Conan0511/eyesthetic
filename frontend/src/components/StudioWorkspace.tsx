import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Cloud,
  Cpu,
  Download,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
  Zap,
} from "lucide-react";
import type {
  AiModelName,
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
  { id: "denoise", label: "Denoise" },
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

  const displayName = file?.name || activeJob?.original_filename || "Untitled";
  const beforeUrl = activeJob?.input_url || previewUrl || "";

  const videoDuration = activeJob?.input_meta?.duration || 0;
  const videoTooLongForLocalAi = mediaType === "video" && videoDuration > 15.5;

  const hasPendingEdits = useMemo(() => {
    if (!activeJob || !isCompleted) return false;
    const prev = activeJob.settings;
    return (
      prev.strength !== settings.strength ||
      prev.scale !== settings.scale ||
      prev.resolution !== settings.resolution ||
      prev.use_ai_upscale !== settings.use_ai_upscale ||
      prev.ai_model !== settings.ai_model ||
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
    <main className="max-w-[1200px] mx-auto px-4 sm:px-8 pt-4 pb-10">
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

      {/* Quiet Editorial Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#555555] hover:text-[#0d0d0d] transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <span className="h-3.5 w-[1px] bg-[#e5e4e0] hidden sm:block" />

          <div className="min-w-0 hidden sm:flex items-center gap-2.5">
            <span className="text-xs font-medium text-[#0d0d0d] truncate max-w-[240px]">
              {displayName}
            </span>
            {isCompleted && activeJob?.output_meta?.width && (
              <span className="font-mono-tech text-[10px] text-[#8a8a8a] uppercase tracking-[0.06em]">
                {activeJob.output_meta.width}×{activeJob.output_meta.height}
                {activeJob.duration_sec !== null ? ` · ${activeJob.duration_sec}s` : ""}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#f4f3f0] disabled:opacity-45 border border-[#e5e4e0] text-xs font-medium text-[#0d0d0d] transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Replace</span>
          </button>

          {isCompleted && activeJob?.output_url && (
            <a
              href={activeJob.output_url}
              download={downloadFilename}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-white text-xs font-medium transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          )}
        </div>
      </div>

      {/* CENTERPIECE PHOTO / VIDEO STAGE */}
      <div className="mb-4">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
            beforeLabel="Before"
            afterLabel="After"
          />
        ) : (
          <div className="relative w-full h-[56vh] sm:h-[64vh] min-h-[340px] max-h-[720px] rounded-2xl overflow-hidden studio-mat border border-[#e7e5e0] flex items-center justify-center">
            {beforeUrl ? (
              mediaType === "photo" ? (
                <img
                  src={beforeUrl}
                  alt="Preview"
                  className="w-full h-full object-contain"
                />
              ) : (
                <video
                  src={beforeUrl}
                  controls={!isRunning}
                  playsInline
                  className="w-full h-full object-contain"
                />
              )
            ) : (
              <p className="text-sm text-[#8a8a8a]">No file selected</p>
            )}

            {/* Krea/Magnific-Inspired Scan-Line Animation (keeps photo visible while processing!) */}
            {isRunning && (
              <>
                <div className="absolute inset-0 bg-black/15 pointer-events-none" />
                <div className="scan-beam pointer-events-none" />
                <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#0d0d0d]/90 backdrop-blur-md text-white shadow-2xl max-w-[90%]">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="text-xs font-medium truncate">
                    {activeJob?.stage || "Analyzing..."}
                  </span>
                  <span className="font-mono-tech text-[11px] text-white/70 shrink-0">
                    {activeJob?.progress || 0}%
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Error Bar */}
      {(error || activeJob?.status === "failed") && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 mb-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error || activeJob?.error}</span>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-3 py-1 rounded-full bg-red-600 text-white font-medium shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* RAZOR-CLEAN FLOATING STUDIO DOCK */}
      <div className="sticky bottom-4 z-20 flex flex-col items-center gap-2.5">
        {/* Optional Advanced Popover Card (Sits cleanly above the dock when opened) */}
        {showAdvanced && (
          <div className="w-full max-w-2xl rounded-2xl bg-white/95 backdrop-blur-xl border border-[#e5e4e0] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.2)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.12em] text-[#737373]">
                Advanced Adjustments
              </span>
              <button
                type="button"
                onClick={() => setShowAdvanced(false)}
                className="p-1 rounded-full hover:bg-[#f3f2ef] text-[#666666]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Output Size / Resolution */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#444444]">
                {mediaType === "photo" ? "Output Scale" : "Video Resolution"}
              </span>
              {mediaType === "photo" ? (
                <div className="inline-flex p-0.5 rounded-full bg-[#f3f2ef] border border-[#e7e5e0]">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("scale", undefined)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                      settings.scale === undefined
                        ? "bg-[#0d0d0d] text-white"
                        : "text-[#666666] hover:text-[#0d0d0d]"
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
                      className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                        settings.scale === sc
                          ? "bg-[#0d0d0d] text-white"
                          : "text-[#666666] hover:text-[#0d0d0d]"
                      }`}
                    >
                      {sc}×
                    </button>
                  ))}
                </div>
              ) : (
                <div className="inline-flex p-0.5 rounded-full bg-[#f3f2ef] border border-[#e7e5e0]">
                  {(["original", "1080p", "2k", "4k"] as VideoResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("resolution", res)}
                      className={`px-3 py-1 rounded-full text-xs font-medium uppercase transition ${
                        (settings.resolution ?? "1080p") === res
                          ? "bg-[#0d0d0d] text-white"
                          : "text-[#666666] hover:text-[#0d0d0d]"
                      }`}
                    >
                      {res === "original" ? "Same" : res}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Engine Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#faf9f7] border border-[#eae9e5]">
                <div className="flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-[#0d0d0d]" />
                  <div>
                    <div className="text-xs font-medium text-[#0d0d0d]">Neural AI (Low-Res)</div>
                    <div className="text-[10px] text-[#8a8a8a]">
                      {mediaType === "video" && videoTooLongForLocalAi
                        ? "Clips ≤ 15s only"
                        : "Local GPU super-res"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={
                    isRunning ||
                    !capabilities?.realesrgan_available ||
                    settings.use_cloud_ai ||
                    videoTooLongForLocalAi
                  }
                  onClick={() => update("use_ai_upscale", !settings.use_ai_upscale)}
                  className={`w-9 h-5 rounded-full transition relative disabled:opacity-35 ${
                    settings.use_ai_upscale && !settings.use_cloud_ai
                      ? "bg-[#0d0d0d]"
                      : "bg-[#d6d3ce]"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                      settings.use_ai_upscale && !settings.use_cloud_ai ? "translate-x-4" : ""
                    }`}
                  />
                </button>
              </div>

              {mediaType === "video" ? (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#faf9f7] border border-[#eae9e5]">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-[#0d0d0d]" />
                    <div>
                      <div className="text-xs font-medium text-[#0d0d0d]">60fps Smooth</div>
                      <div className="text-[10px] text-[#8a8a8a]">Motion interpolation</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isRunning || settings.use_cloud_ai}
                    onClick={() => update("fps_boost", !settings.fps_boost)}
                    className={`w-9 h-5 rounded-full transition relative disabled:opacity-35 ${
                      settings.fps_boost ? "bg-[#0d0d0d]" : "bg-[#d6d3ce]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                        settings.fps_boost ? "translate-x-4" : ""
                      }`}
                    />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#faf9f7] border border-[#eae9e5]">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-3.5 h-3.5 text-[#0d0d0d]" />
                    <div>
                      <div className="text-xs font-medium text-[#0d0d0d]">Cloud GPU</div>
                      <div className="text-[10px] text-[#8a8a8a]">
                        {hasCloudToken ? (
                          "Replicate ready"
                        ) : (
                          <button
                            type="button"
                            onClick={onOpenSettings}
                            className="underline text-[#0d0d0d]"
                          >
                            Add key
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isRunning || !hasCloudToken}
                    onClick={() => update("use_cloud_ai", !settings.use_cloud_ai)}
                    className={`w-9 h-5 rounded-full transition relative disabled:opacity-35 ${
                      settings.use_cloud_ai ? "bg-[#0d0d0d]" : "bg-[#d6d3ce]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                        settings.use_cloud_ai ? "translate-x-4" : ""
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            {/* Photo AI Model */}
            {mediaType === "photo" && settings.use_ai_upscale && !settings.use_cloud_ai && (
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "realesrgan-x4plus", label: "Photo Pro" },
                    { id: "realesr-animevideov3", label: "Fast" },
                    { id: "realesrgan-x4plus-anime", label: "Illustration" },
                  ] as Array<{ id: AiModelName; label: string }>
                ).map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("ai_model", mod.id)}
                    className={`py-1.5 rounded-lg border text-[11px] font-medium transition ${
                      settings.ai_model === mod.id
                        ? "bg-[#0d0d0d] text-white border-[#0d0d0d]"
                        : "bg-white text-[#666666] border-[#e5e4e0] hover:text-[#0d0d0d]"
                    }`}
                  >
                    {mod.label}
                  </button>
                ))}
              </div>
            )}

            {/* Fine-Tune Hairline Sliders */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 pt-1">
              {[
                { key: "sharpness" as const, label: "Sharpness", min: -50, max: 100 },
                { key: "denoise" as const, label: "Denoise", min: 0, max: 100 },
                { key: "brightness" as const, label: "Brightness", min: -50, max: 50 },
                { key: "vibrance" as const, label: "Vibrance", min: -50, max: 100 },
              ].map((sl) => (
                <div key={sl.key}>
                  <div className="flex justify-between text-[11px] mb-1.5">
                    <span className="text-[#555555]">{sl.label}</span>
                    <span className="font-mono-tech text-[#8a8a8a]">
                      {settings[sl.key] > 0 ? `+${settings[sl.key]}` : settings[sl.key]}
                    </span>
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
                className="inline-flex items-center gap-1 text-[11px] text-[#737373] hover:text-[#0d0d0d]"
              >
                <RotateCcw className="w-3 h-3" />
                Reset sliders
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => {
                  setShowAdvanced(false);
                  onRunEnhance();
                }}
                className="px-4 py-1.5 rounded-full bg-[#0d0d0d] text-white text-xs font-medium hover:bg-[#2a2a2a] transition"
              >
                Apply Adjustments
              </button>
            </div>
          </div>
        )}

        {/* Primary Floating Monochrome Dock */}
        <div className="w-full max-w-3xl rounded-2xl sm:rounded-full bg-white/94 backdrop-blur-xl border border-[#e5e4e0] shadow-[0_14px_40px_-14px_rgba(0,0,0,0.16)] px-3 py-2.5 sm:px-4 sm:py-2 flex flex-col sm:flex-row sm:items-center gap-3">
          {/* 1-Tap Look Pills */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {SIMPLE_PRESETS.map((p) => {
              const active = settings.mode === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleQuickPresetClick(p.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-45 ${
                    active
                      ? "bg-[#0d0d0d] text-white"
                      : "text-[#666666] hover:text-[#0d0d0d] hover:bg-[#f3f2ef]"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <span className="hidden sm:block h-5 w-[1px] bg-[#e7e5e0] shrink-0" />

          {/* Strength + Apply + Adjust */}
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-1 min-w-[110px]">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[#8a8a8a] shrink-0">
                Mix
              </span>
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
                title="Double-click to reset to 85%"
              />
              <span className="font-mono-tech text-[11px] text-[#0d0d0d] w-8 text-right shrink-0">
                {settings.strength}%
              </span>
            </div>

            {(hasPendingEdits || (!isCompleted && !isRunning)) && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onRunEnhance()}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-white text-xs font-medium shrink-0 transition"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Apply</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`p-2 rounded-full transition shrink-0 ${
                showAdvanced
                  ? "bg-[#0d0d0d] text-white"
                  : "text-[#555555] hover:text-[#0d0d0d] hover:bg-[#f3f2ef]"
              }`}
              title="Advanced Adjustments"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
};
