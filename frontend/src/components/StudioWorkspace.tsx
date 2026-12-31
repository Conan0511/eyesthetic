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
    <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-12">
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

      {/* Minimal Top Studio Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 text-xs font-semibold text-slate-700 shadow-xs transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          <div className="min-w-0 hidden sm:block">
            <p className="text-xs font-semibold text-slate-800 truncate max-w-[260px]">
              {displayName}
            </p>
            {isCompleted && activeJob?.output_meta?.width && (
              <p className="text-[11px] text-slate-400 leading-tight">
                {activeJob.output_meta.width}×{activeJob.output_meta.height}
                {activeJob.duration_sec !== null ? ` · Enhanced in ${activeJob.duration_sec}s` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-200/90 text-xs font-semibold text-slate-700 shadow-xs transition"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-500" />
            <span>New File</span>
          </button>

          {isCompleted && activeJob?.output_url && (
            <a
              href={activeJob.output_url}
              download={downloadFilename}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold shadow-[0_8px_20px_-6px_rgba(15,23,42,0.45)] transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save {mediaType === "video" ? "Video" : "Photo"}</span>
            </a>
          )}
        </div>
      </div>

      {/* FULL-BLEED CENTERPIECE CANVAS */}
      <div className="mb-4">
        {isCompleted && activeJob?.output_url ? (
          <CompareSlider
            mediaType={mediaType}
            beforeUrl={beforeUrl}
            afterUrl={activeJob.output_url}
            beforeLabel="Before"
            afterLabel="Enhanced"
          />
        ) : (
          <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[66vh] rounded-[28px] overflow-hidden bg-slate-100/80 border border-white shadow-[0_24px_60px_-20px_rgba(15,23,42,0.16)] ring-1 ring-slate-900/[0.06] flex items-center justify-center checker-bg">
            {beforeUrl ? (
              mediaType === "photo" ? (
                <img
                  src={beforeUrl}
                  alt="Preview"
                  className={`w-full h-full object-contain transition duration-500 ${
                    isRunning ? "opacity-55 scale-[1.01] blur-[1px]" : ""
                  }`}
                />
              ) : (
                <video
                  src={beforeUrl}
                  controls={!isRunning}
                  playsInline
                  className={`w-full h-full object-contain transition ${
                    isRunning ? "opacity-55" : ""
                  }`}
                />
              )
            ) : (
              <p className="text-sm text-slate-400">No file selected</p>
            )}

            {/* Frosted Pearl Live Progress Overlay */}
            {isRunning && (
              <div className="absolute inset-0 bg-white/55 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
                <div className="w-14 h-14 rounded-2xl bg-white border border-indigo-100 shadow-lg flex items-center justify-center mb-4">
                  <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
                </div>
                <p className="font-display text-lg font-bold text-slate-900 mb-1">
                  Enhancing automatically...
                </p>
                <p className="text-xs text-slate-500 mb-4 max-w-xs">
                  {activeJob?.stage || "Analyzing your file..."}
                </p>
                <div className="w-full max-w-xs h-2 rounded-full bg-slate-200/90 overflow-hidden mb-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 transition-all duration-300"
                    style={{ width: `${Math.max(8, activeJob?.progress || 10)}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-semibold text-indigo-600">
                  {activeJob?.progress || 0}%
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Subtle AI Auto Result Ribbon */}
      {isCompleted && activeJob?.output_meta?.auto_summary && (
        <div className="flex items-center justify-center mb-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-xs font-medium text-emerald-800 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{activeJob.output_meta.auto_summary}</span>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {(error || activeJob?.status === "failed") && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 mb-4">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-900">Something went wrong</p>
              <p className="text-rose-700 mt-0.5">{error || activeJob?.error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRunEnhance()}
            className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-semibold shrink-0 transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* SLEEK FLOATING PEARL BOTTOM STUDIO DOCK */}
      <div className="sticky bottom-3 z-20 rounded-[28px] glass-dock p-3.5 sm:p-4 space-y-3.5">
        {/* Dock Row 1: 1-Tap Look Pills (Horizontally scrollable on iPhone!) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {SIMPLE_PRESETS.map((p) => {
            const active = settings.mode === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isRunning}
                onClick={() => handleQuickPresetClick(p.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition disabled:opacity-50 ${
                  active
                    ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                    : "bg-white/80 text-slate-600 border-slate-200/80 hover:border-indigo-300 hover:text-indigo-700"
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dock Row 2: Strength Slider + Apply + Advanced Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2.5 border-t border-slate-900/[0.06]">
          <div className="flex items-center gap-3 flex-1">
            <span className="text-xs font-semibold text-slate-500 shrink-0">Strength</span>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              disabled={isRunning}
              value={settings.strength}
              onChange={(e) => update("strength", parseInt(e.target.value, 10))}
              className="studio-slider flex-1"
            />
            <span className="text-xs font-mono font-semibold text-indigo-600 w-9 text-right shrink-0">
              {settings.strength}%
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {(hasPendingEdits || (!isCompleted && !isRunning)) && (
              <button
                type="button"
                disabled={isRunning}
                onClick={() => onRunEnhance()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-500 to-sky-500 hover:brightness-105 text-white font-semibold text-xs shadow-md shadow-indigo-500/25 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isCompleted ? "Apply" : "Enhance"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition ${
                showAdvanced
                  ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                  : "bg-slate-100/80 hover:bg-slate-100 border-transparent text-slate-600"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Advanced</span>
              {showAdvanced ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Panel (Tucked out of sight for beginners) */}
        {showAdvanced && (
          <div className="pt-3.5 border-t border-slate-900/[0.06] space-y-4">
            {/* Resolution / Scale */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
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
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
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
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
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
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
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
              <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/70">
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-800">Deep Neural AI</div>
                    <div className="text-[10px] text-slate-500">
                      {mediaType === "video" && videoTooLongForLocalAi
                        ? "Only for short clips ≤ 15s"
                        : "Local GPU rebuild for low-res files"}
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
                      : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                      settings.use_ai_upscale && !settings.use_cloud_ai ? "translate-x-5" : ""
                    }`}
                  />
                </button>
              </div>

              {mediaType === "video" ? (
                <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <Zap className="w-4 h-4 text-sky-500 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">60fps Smooth</div>
                      <div className="text-[10px] text-slate-500">Fluid motion frames</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isRunning || settings.use_cloud_ai}
                    onClick={() => update("fps_boost", !settings.fps_boost)}
                    className={`w-10 h-5 rounded-full transition relative shrink-0 disabled:opacity-40 ${
                      settings.fps_boost ? "bg-sky-500" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        settings.fps_boost ? "translate-x-5" : ""
                      }`}
                    />
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50/90 border border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <Cloud className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">Cloud GPU</div>
                      <div className="text-[10px] text-slate-500">
                        {hasCloudToken ? (
                          "Replicate ready"
                        ) : (
                          <button
                            type="button"
                            onClick={onOpenSettings}
                            className="text-indigo-600 underline font-medium"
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
                      settings.use_cloud_ai ? "bg-indigo-600" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                        settings.use_cloud_ai ? "translate-x-5" : ""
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
                    className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold transition ${
                      settings.ai_model === mod.id
                        ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                        : "bg-white border-slate-200 text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {mod.label}
                  </button>
                ))}
              </div>
            )}

            {/* Manual Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/70">
              {[
                { key: "sharpness" as const, label: "Sharpness", min: -50, max: 100 },
                { key: "denoise" as const, label: "Denoise", min: 0, max: 100 },
                { key: "brightness" as const, label: "Brightness", min: -50, max: 50 },
                { key: "vibrance" as const, label: "Color Vibrance", min: -50, max: 100 },
              ].map((sl) => (
                <div key={sl.key}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-600 font-medium">{sl.label}</span>
                    <span className="font-mono text-slate-500">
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
                className="sm:col-span-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 w-fit"
              >
                <RotateCcw className="w-3 h-3" />
                Reset manual sliders
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
