import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  Download,
  Loader2,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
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
  onRunEnhance: (overrideSettings?: EnhancementSettings) => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const SIMPLE_PRESETS: Array<{
  id: EnhancementModeId;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "auto", label: "Auto Magic", icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: "portrait", label: "Portrait", icon: <UserCheck className="w-3.5 h-3.5" /> },
  { id: "night", label: "Night Fix", icon: <Moon className="w-3.5 h-3.5" /> },
  { id: "old_restore", label: "Old Photo", icon: <Wand2 className="w-3.5 h-3.5" /> },
  { id: "color", label: "Vivid", icon: <Palette className="w-3.5 h-3.5" /> },
  { id: "denoise", label: "Clean Grain", icon: <Waves className="w-3.5 h-3.5" /> },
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

  const displayName = file?.name || activeJob?.original_filename || "Your Media";
  const beforeUrl = activeJob?.input_url || previewUrl || "";

  const videoDuration = activeJob?.input_meta?.duration || 0;
  const videoTooLongForLocalAi = mediaType === "video" && videoDuration > 15.5;

  // Detect whether user changed strength/advanced controls compared to the current result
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

  // Clicking a preset pill re-enhances immediately in 1 click (just like Wink!)
  const handleQuickPresetClick = (presetId: EnhancementModeId) => {
    if (isRunning) return;
    const nextSettings: EnhancementSettings = { ...settings, mode: presetId };
    onChangeSettings(nextSettings);
    onRunEnhance(nextSettings);
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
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

      {/* Simple Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBackHome}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>

        <span className="text-xs sm:text-sm text-zinc-400 truncate max-w-[45%]">{displayName}</span>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isRunning}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-zinc-800 text-xs font-medium text-zinc-200 transition"
        >
          <Upload className="w-3.5 h-3.5 text-violet-400" />
          <span>New File</span>
        </button>
      </div>

      {/* HERO CANVAS: Before/After Compare OR Live Progress */}
      <div className="mb-4">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
            beforeLabel="Before"
            afterLabel="After · Enhanced"
          />
        ) : (
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[65vh] rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800/90 flex items-center justify-center checker-bg shadow-2xl">
            {beforeUrl ? (
              mediaType === "photo" ? (
                <img
                  src={beforeUrl}
                  alt="Preview"
                  className={`w-full h-full object-contain transition duration-500 ${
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
              <p className="text-sm text-zinc-500">No file selected</p>
            )}

            {isRunning && (
              <div className="absolute inset-0 bg-zinc-950/65 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-400/40 flex items-center justify-center mb-4">
                  <Loader2 className="w-7 h-7 text-violet-300 animate-spin" />
                </div>
                <p className="text-base sm:text-lg font-semibold text-white mb-1">
                  Enhancing automatically...
                </p>
                <p className="text-xs text-zinc-300 mb-4 max-w-sm">
                  {activeJob?.stage || "Analyzing your file..."}
                </p>
                <div className="w-full max-w-xs h-2 rounded-full bg-zinc-800 overflow-hidden mb-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 transition-all duration-300"
                    style={{ width: `${Math.max(8, activeJob?.progress || 10)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-violet-300">
                  {activeJob?.progress || 0}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Error Banner */}
      {(error || activeJob?.status === "failed") && (
        <div className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200 mb-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-100">Something went wrong</p>
              <p className="text-red-200/80 mt-0.5">{error || activeJob?.error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-100 font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary Result Action Bar (Auto Summary + Giant Download Button) */}
      {isCompleted && activeJob && activeJob.output_url && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 mb-5">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-sm text-white">
                {activeJob.output_meta?.auto_summary
                  ? `AI Auto: ${activeJob.output_meta.auto_summary}`
                  : "Ready! Swipe the slider above to compare"}
              </p>
              <p className="text-zinc-400 mt-0.5">
                {activeJob.input_meta?.width}×{activeJob.input_meta?.height} →{" "}
                <span className="text-emerald-300 font-medium">
                  {activeJob.output_meta?.width}×{activeJob.output_meta?.height}
                </span>
                {activeJob.duration_sec !== null ? ` · Done in ${activeJob.duration_sec}s` : ""}
              </p>
            </div>
          </div>

          <a
            href={activeJob.output_url}
            download={`eyesthetic_${displayName.replace(/\.[^.]+$/, "")}${
              mediaType === "video" ? ".mp4" : activeJob.output_url.endsWith(".png") ? ".png" : ".jpg"
            }`}
            className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm transition shrink-0 shadow-lg shadow-emerald-500/25"
          >
            <Download className="w-4 h-4" />
            <span>Save {mediaType === "video" ? "Video" : "Photo"}</span>
          </a>
        </div>
      )}

      {/* SIMPLE WINK-STYLE CONTROL CARD */}
      <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800/90 p-4 sm:p-5 space-y-5">
        {/* 1-Tap Style Switcher */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-zinc-300">
              Try a Different Look <span className="text-zinc-500 font-normal">(1 tap)</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SIMPLE_PRESETS.map((p) => {
              const active = settings.mode === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleQuickPresetClick(p.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition disabled:opacity-50 ${
                    active
                      ? "bg-violet-600 text-white border-violet-400 shadow-[0_0_15px_rgba(139,92,246,0.35)]"
                      : "bg-zinc-950/80 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                  }`}
                >
                  {p.icon}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Single Simple Strength Slider */}
        <div className="pt-1 border-t border-zinc-800/70">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-zinc-300">
              Enhancement Strength
            </label>
            <span className="text-xs font-mono text-violet-300 font-semibold">
              {settings.strength}%
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            disabled={isRunning}
            value={settings.strength}
            onChange={(e) => update("strength", parseInt(e.target.value, 10))}
            className="studio-slider w-full"
          />
          <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
            <span>Subtle</span>
            <span>Balanced</span>
            <span>Strong</span>
          </div>
        </div>

        {/* Apply button appears cleanly only when user tweaks Strength or Advanced */}
        {(hasPendingEdits || (!isCompleted && !isRunning)) && (
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onRunEnhance()}
            className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 hover:brightness-110 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-violet-600/25 transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{isCompleted ? "Apply Changes" : "Enhance Now"}</span>
          </button>
        )}

        {/* COLLAPSED ADVANCED SETTINGS (Hidden from beginners by default!) */}
        <div className="pt-2 border-t border-zinc-800/70">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-medium text-zinc-400 hover:text-zinc-200 transition"
          >
            <span className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Advanced Options</span>
              <span className="text-[10px] text-zinc-500">(Resolution, 60fps, Manual Sliders)</span>
            </span>
            {showAdvanced ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-4 pt-3 border-t border-zinc-800/60">
              {/* Resolution / Scale */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  {mediaType === "photo" ? "Output Size" : "Video Resolution"}
                </label>
                {mediaType === "photo" ? (
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => update("scale", undefined)}
                      className={`py-2 px-2 rounded-xl border text-xs font-semibold transition ${
                        settings.scale === undefined
                          ? "bg-violet-600 text-white border-violet-400"
                          : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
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
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition ${
                          settings.scale === sc
                            ? "bg-violet-600 text-white border-violet-400"
                            : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                        }`}
                      >
                        {sc === 1 ? "1×" : sc === 2 ? "2× HD" : "4×"}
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
                          (settings.resolution ?? "1080p") === res
                            ? "bg-violet-600 text-white border-violet-400"
                            : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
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
                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-200">Deep Neural AI</div>
                      <div className="text-[10px] text-zinc-500">
                        {mediaType === "video" && videoTooLongForLocalAi
                          ? "Only for short clips ≤ 15s"
                          : "Local GPU detail rebuild"}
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
                    className={`w-10 h-5 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                      settings.use_ai_upscale && !settings.use_cloud_ai
                        ? "bg-emerald-500"
                        : "bg-zinc-700"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                        settings.use_ai_upscale && !settings.use_cloud_ai ? "translate-x-5" : ""
                      }`}
                    />
                  </button>
                </div>

                {mediaType === "video" ? (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-zinc-200">60fps Smooth</div>
                        <div className="text-[10px] text-zinc-500">Smoother motion</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRunning || settings.use_cloud_ai}
                      onClick={() => update("fps_boost", !settings.fps_boost)}
                      className={`w-10 h-5 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                        settings.fps_boost ? "bg-cyan-500" : "bg-zinc-700"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                          settings.fps_boost ? "translate-x-5" : ""
                        }`}
                      />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                    <div className="flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-violet-400 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-zinc-200">Cloud GPU</div>
                        <div className="text-[10px] text-zinc-500">
                          {hasCloudToken ? (
                            "Replicate ready"
                          ) : (
                            <button
                              type="button"
                              onClick={onOpenSettings}
                              className="text-violet-300 underline"
                            >
                              Add key in Settings
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isRunning || !hasCloudToken}
                      onClick={() => update("use_cloud_ai", !settings.use_cloud_ai)}
                      className={`w-10 h-5 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                        settings.use_cloud_ai ? "bg-violet-500" : "bg-zinc-700"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                          settings.use_cloud_ai ? "translate-x-5" : ""
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>

              {/* Photo Speed vs Quality Model */}
              {mediaType === "photo" && settings.use_ai_upscale && !settings.use_cloud_ai && (
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    AI Speed / Style
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "realesrgan-x4plus", label: "Best Quality" },
                        { id: "realesr-animevideov3", label: "Fast (~2s)" },
                        { id: "realesrgan-x4plus-anime", label: "Illustration" },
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
                </div>
              )}

              {/* Manual Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-zinc-950/60 p-3.5 rounded-xl border border-zinc-800/80">
                {[
                  { key: "sharpness" as const, label: "Sharpness", min: -50, max: 100 },
                  { key: "denoise" as const, label: "Denoise", min: 0, max: 100 },
                  { key: "brightness" as const, label: "Brightness", min: -50, max: 50 },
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
                  className="sm:col-span-2 flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white w-fit"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset manual sliders
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
