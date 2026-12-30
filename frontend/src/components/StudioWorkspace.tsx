import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
  UserCheck,
  Wand2,
  Waves,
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
  onRunEnhance: () => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const MODE_OPTIONS: Array<{
  id: EnhancementModeId;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  { id: "ai_uhd", label: "AI Ultra HD", desc: "Unblur & upscale", icon: <Sparkles className="w-4 h-4" /> },
  { id: "portrait", label: "Portrait", desc: "Face & fill-light", icon: <UserCheck className="w-4 h-4" /> },
  { id: "night", label: "Night View", desc: "Low-light rescue", icon: <Moon className="w-4 h-4" /> },
  { id: "old_restore", label: "Old Restore", desc: "Revive faded media", icon: <Wand2 className="w-4 h-4" /> },
  { id: "denoise", label: "Pro Denoise", desc: "Remove grain", icon: <Waves className="w-4 h-4" /> },
  { id: "color", label: "Vivid Color", desc: "HDR color pop", icon: <Palette className="w-4 h-4" /> },
];

const formatBytes = (bytes?: number) => {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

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
  const [showFineTune, setShowFineTune] = useState(false);

  const isRunning =
    isSubmitting || activeJob?.status === "queued" || activeJob?.status === "processing";
  const isCompleted = activeJob?.status === "completed" && Boolean(activeJob.output_url);

  const displayName = file?.name || activeJob?.original_filename || "Selected Media";
  const beforeUrl = activeJob?.input_url || previewUrl || "";

  // Auto-disable local AI video toggle if video > 15s (warn user cleanly)
  const videoDuration = activeJob?.input_meta?.duration || 0;
  const videoTooLongForLocalAi = mediaType === "video" && videoDuration > 15.5;

  const update = <K extends keyof EnhancementSettings>(key: K, val: EnhancementSettings[K]) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  const resetFineTune = () => {
    onChangeSettings({
      ...settings,
      sharpness: 0,
      denoise: 0,
      brightness: 0,
      vibrance: 0,
    });
  };

  const hasFineTuneChanges = useMemo(
    () =>
      settings.sharpness !== 0 ||
      settings.denoise !== 0 ||
      settings.brightness !== 0 ||
      settings.vibrance !== 0,
    [settings]
  );

  // Sync default AI toggle nicely when switching between photo and video
  useEffect(() => {
    if (mediaType === "video" && videoTooLongForLocalAi && settings.use_ai_upscale) {
      update("use_ai_upscale", false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaType, videoTooLongForLocalAi]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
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

      {/* Top Studio Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Tools</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            {mediaType === "photo" ? (
              <ImageIcon className="w-4 h-4 text-violet-400 shrink-0" />
            ) : (
              <Film className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span className="text-sm font-medium text-zinc-200 truncate">{displayName}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
        >
          <Upload className="w-3.5 h-3.5 text-violet-400" />
          <span>Change Media</span>
        </button>
      </div>

      {/* Main Two-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Preview / Compare Canvas */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
          {isCompleted && activeJob?.output_url ? (
            <CompareSlider
              mediaType={mediaType}
              beforeUrl={beforeUrl}
              afterUrl={activeJob.output_url}
              beforeLabel={
                activeJob.input_meta?.width
                  ? `Original · ${activeJob.input_meta.width}×${activeJob.input_meta.height}`
                  : "Original"
              }
              afterLabel={
                activeJob.output_meta?.width
                  ? `Enhanced · ${activeJob.output_meta.width}×${activeJob.output_meta.height}`
                  : "Enhanced"
              }
            />
          ) : (
            <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[68vh] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/90 flex items-center justify-center checker-bg shadow-2xl">
              {beforeUrl ? (
                mediaType === "photo" ? (
                  <img
                    src={beforeUrl}
                    alt="Preview"
                    className={`w-full h-full object-contain transition ${
                      isRunning ? "opacity-45 scale-[1.01] blur-[1px]" : ""
                    }`}
                  />
                ) : (
                  <video
                    src={beforeUrl}
                    controls={!isRunning}
                    playsInline
                    className={`w-full h-full object-contain transition ${
                      isRunning ? "opacity-45" : ""
                    }`}
                  />
                )
              ) : (
                <p className="text-sm text-zinc-500">No media loaded</p>
              )}

              {/* Live Processing Overlay */}
              {isRunning && (
                <div className="absolute inset-0 bg-zinc-950/65 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-400/40 flex items-center justify-center mb-4">
                    <Loader2 className="w-7 h-7 text-violet-300 animate-spin" />
                  </div>
                  <p className="text-base font-semibold text-white mb-1">
                    {activeJob?.stage || "Uploading to enhancement engine..."}
                  </p>
                  <p className="text-xs text-zinc-400 mb-4">
                    {settings.use_cloud_ai
                      ? "Processing on Cloud GPU"
                      : settings.use_ai_upscale && capabilities?.realesrgan_available
                      ? "Running Real-ESRGAN Neural GPU Restoration"
                      : "Running Local Enhancement Pipeline"}
                  </p>
                  <div className="w-full max-w-xs h-2 rounded-full bg-zinc-800 overflow-hidden mb-2">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 transition-all duration-300"
                      style={{ width: `${Math.max(6, activeJob?.progress || 8)}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-violet-300">
                    {activeJob?.progress || 0}%
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {(error || activeJob?.status === "failed") && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-100">Enhancement Error</p>
                <p className="text-red-200/80 mt-0.5">{error || activeJob?.error}</p>
              </div>
            </div>
          )}

          {/* Completed Summary & Download Card */}
          {isCompleted && activeJob && activeJob.output_url && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-white">Enhancement Complete</span>
                    {activeJob.duration_sec !== null && (
                      <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono text-[11px]">
                        {activeJob.duration_sec}s
                      </span>
                    )}
                    {activeJob.output_meta?.faces_detected ? (
                      <span className="px-2 py-0.5 rounded-full bg-pink-500/15 border border-pink-500/30 text-pink-200 text-[11px]">
                        {activeJob.output_meta.faces_detected} face
                        {activeJob.output_meta.faces_detected > 1 ? "s" : ""} refined
                      </span>
                    ) : null}
                  </div>
                  <p className="text-zinc-300">
                    {activeJob.input_meta?.width}×{activeJob.input_meta?.height} (
                    {formatBytes(activeJob.input_meta?.file_size)}) →{" "}
                    <strong className="text-emerald-300">
                      {activeJob.output_meta?.width}×{activeJob.output_meta?.height}
                    </strong>{" "}
                    ({formatBytes(activeJob.output_meta?.file_size)})
                    {activeJob.output_meta?.fps ? ` · ${Math.round(activeJob.output_meta.fps)}fps` : ""}
                  </p>
                  {activeJob.engine_used && (
                    <p className="text-[11px] text-zinc-400">{activeJob.engine_used}</p>
                  )}
                </div>
              </div>

              <a
                href={activeJob.output_url}
                download={`eyesthetic_${activeJob.settings.mode}_${displayName.replace(/\.[^.]+$/, "")}${
                  mediaType === "video" ? ".mp4" : activeJob.output_url.endsWith(".png") ? ".png" : ".jpg"
                }`}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm transition shrink-0 shadow-lg shadow-emerald-500/20"
              >
                <Download className="w-4 h-4" />
                <span>Download {mediaType === "video" ? "Video" : "Photo"}</span>
              </a>
            </div>
          )}
        </div>

        {/* RIGHT: Wink-Style Control Panel */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-2xl bg-zinc-900/75 border border-zinc-800/90 p-4 sm:p-5 flex flex-col gap-5">
          {/* 1. Restoration Mode Grid */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Restoration Mode
              </label>
              <span className="text-[11px] text-violet-300 font-medium capitalize">
                {settings.mode.replace("_", " ")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {MODE_OPTIONS.map((m) => {
                const active = settings.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("mode", m.id)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                      active
                        ? "bg-violet-600/20 border-violet-400/70 text-white shadow-[0_0_15px_rgba(139,92,246,0.2)]"
                        : "bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-lg ${
                        active ? "bg-violet-500 text-white" : "bg-zinc-900 text-zinc-400"
                      }`}
                    >
                      {m.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{m.label}</div>
                      <div className="text-[10px] text-zinc-400 truncate">{m.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Target Resolution / Upscale */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              {mediaType === "photo" ? "Super-Resolution Scale" : "Target Video Resolution"}
            </label>
            {mediaType === "photo" ? (
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 4] as PhotoScale[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("scale", sc)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                      settings.scale === sc
                        ? "bg-violet-600 text-white border-violet-400"
                        : "bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    {sc === 1 ? "1× Original" : sc === 2 ? "2× HD+" : "4× Ultra"}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {(["original", "1080p", "2k", "4k"] as VideoResolution[]).map((res) => (
                  <button
                    key={res}
                    type="button"
                    disabled={isRunning}
                    onClick={() => update("resolution", res)}
                    className={`py-2 px-2 rounded-xl border text-xs font-semibold uppercase transition ${
                      settings.resolution === res
                        ? "bg-violet-600 text-white border-violet-400"
                        : "bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    {res === "original" ? "Orig" : res}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3. Wink-Style Enhancement Strength Slider */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Enhancement Strength
              </label>
              <span className="text-xs font-mono font-semibold text-violet-300">
                {settings.strength}%
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              disabled={isRunning}
              value={settings.strength}
              onChange={(e) => update("strength", parseInt(e.target.value, 10))}
              className="studio-slider w-full"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
              <span>Natural / Subtle</span>
              <span>Balanced (85%)</span>
              <span>Maximum</span>
            </div>
          </div>

          {/* 4. AI Engine & Video Pro Toggles */}
          <div className="space-y-2.5 pt-1 border-t border-zinc-800/80">
            {/* Local Neural GPU Toggle */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
              <div className="flex items-start gap-2.5">
                <Cpu className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-zinc-100">
                    Real-ESRGAN Neural GPU AI
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {!capabilities?.realesrgan_available
                      ? "Installing / unavailable — using CV engine"
                      : mediaType === "photo"
                      ? "Rebuilds real textures on local GPU ($0 free)"
                      : videoTooLongForLocalAi
                      ? "Best for short clips ≤ 15s (using fast FFmpeg Pro)"
                      : "Neural 2× AI per frame (best for clips ≤ 15s)"}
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
                className={`w-11 h-6 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                  settings.use_ai_upscale && !settings.use_cloud_ai
                    ? "bg-emerald-500"
                    : "bg-zinc-700"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                    settings.use_ai_upscale && !settings.use_cloud_ai ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>

            {/* Photo AI Model Selector */}
            {mediaType === "photo" &&
              settings.use_ai_upscale &&
              !settings.use_cloud_ai &&
              capabilities?.realesrgan_available && (
                <div className="grid grid-cols-3 gap-1.5 px-1">
                  {(
                    [
                      { id: "realesrgan-x4plus", label: "Photo Pro" },
                      { id: "realesr-animevideov3", label: "Fast AI" },
                      { id: "realesrgan-x4plus-anime", label: "Anime / UI" },
                    ] as Array<{ id: AiModelName; label: string }>
                  ).map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("ai_model", mod.id)}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition ${
                        settings.ai_model === mod.id
                          ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {mod.label}
                    </button>
                  ))}
                </div>
              )}

            {/* Video 60fps Interpolation Toggle */}
            {mediaType === "video" && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                <div className="flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-zinc-100">
                      60fps Motion Smoothness
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Generates extra smooth frames (slower render)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isRunning || settings.use_cloud_ai}
                  onClick={() => update("fps_boost", !settings.fps_boost)}
                  className={`w-11 h-6 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                    settings.fps_boost ? "bg-cyan-500" : "bg-zinc-700"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.fps_boost ? "translate-x-5" : ""
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Optional Cloud AI Toggle */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
              <div className="flex items-start gap-2.5">
                <Cloud className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-zinc-100">
                    Turbo Cloud GPU (Optional)
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {hasCloudToken ? (
                      "Replicate API ready (GFPGAN Face + 4K)"
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="text-violet-300 underline hover:text-violet-200"
                      >
                        Add Replicate key in Settings
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isRunning || !hasCloudToken}
                onClick={() => update("use_cloud_ai", !settings.use_cloud_ai)}
                className={`w-11 h-6 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                  settings.use_cloud_ai ? "bg-violet-500" : "bg-zinc-700"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                    settings.use_cloud_ai ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 5. Expandable Manual Fine-Tune Sliders */}
          <div className="border-t border-zinc-800/80 pt-3">
            <button
              type="button"
              onClick={() => setShowFineTune((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-zinc-300 hover:text-white transition"
            >
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                Manual Fine-Tune
                {hasFineTuneChanges && (
                  <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                )}
              </span>
              {showFineTune ? (
                <ChevronUp className="w-4 h-4 text-zinc-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-zinc-500" />
              )}
            </button>

            {showFineTune && (
              <div className="mt-3 space-y-3 bg-zinc-950/60 p-3 rounded-xl border border-zinc-800/80">
                {[
                  { key: "sharpness" as const, label: "Extra Clarity / Sharpness", min: -50, max: 100 },
                  { key: "denoise" as const, label: "Extra Denoise", min: 0, max: 100 },
                  { key: "brightness" as const, label: "Brightness / Exposure", min: -50, max: 50 },
                  { key: "vibrance" as const, label: "Color Vibrance", min: -50, max: 100 },
                ].map((sl) => (
                  <div key={sl.key}>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-zinc-400">{sl.label}</span>
                      <span className="font-mono text-zinc-300">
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
                      onChange={(e) => update(sl.key, parseInt(e.target.value, 10))}
                      className="studio-slider w-full"
                    />
                  </div>
                ))}
                {hasFineTuneChanges && (
                  <button
                    type="button"
                    onClick={resetFineTune}
                    className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset fine-tune sliders
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 6. Primary Enhance CTA */}
          <button
            type="button"
            disabled={isRunning || (!file && !activeJob)}
            onClick={onRunEnhance}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(139,92,246,0.38)] transition"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Enhancing ({activeJob?.progress || 0}%)...</span>
              </>
            ) : isCompleted ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Re-Enhance with New Settings</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Enhance {mediaType === "video" ? "Video" : "Photo"} Now</span>
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
};
