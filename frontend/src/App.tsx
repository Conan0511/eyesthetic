import React, { useCallback, useEffect, useRef, useState } from "react";
import { History, Settings } from "lucide-react";
import {
  deleteJob,
  fetchCapabilities,
  fetchJob,
  fetchRecentJobs,
  startEnhancement,
} from "./api";
import { HistoryDrawer } from "./components/HistoryDrawer";
import { HomeDashboard } from "./components/HomeDashboard";
import { SettingsModal } from "./components/SettingsModal";
import { StudioWorkspace } from "./components/StudioWorkspace";
import {
  DEFAULT_SETTINGS,
  type Capabilities,
  type CloudModelId,
  type EnhanceJob,
  type EnhancementModeId,
  type EnhancementSettings,
  type MediaType,
} from "./types";

const TOKEN_STORAGE_KEY = "eyesthetic_replicate_token";
const COLAB_STORAGE_KEY = "eyesthetic_colab_gpu_url";
const CLOUD_MODEL_STORAGE_KEY = "eyesthetic_cloud_model";

function detectMediaType(file: File): MediaType {
  if (file.type.startsWith("video/")) return "video";
  const lower = file.name.toLowerCase();
  if (/\.(mp4|mov|mkv|avi|webm|m4v|3gp)$/.test(lower)) return "video";
  return "photo";
}

export const App: React.FC = () => {
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [history, setHistory] = useState<EnhanceJob[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [replicateToken, setReplicateToken] = useState<string>(
    () => localStorage.getItem(TOKEN_STORAGE_KEY) || ""
  );
  const [colabGpuUrl, setColabGpuUrl] = useState<string>(
    () => localStorage.getItem(COLAB_STORAGE_KEY) || ""
  );
  const [cloudModel, setCloudModel] = useState<CloudModelId>(
    () => (localStorage.getItem(CLOUD_MODEL_STORAGE_KEY) as CloudModelId) || "topaz"
  );

  // Studio state
  const [inStudio, setInStudio] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<MediaType>("photo");
  const [settings, setSettings] = useState<EnhancementSettings>(DEFAULT_SETTINGS);
  const [activeJob, setActiveJob] = useState<EnhanceJob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  const loadInitialData = useCallback(async () => {
    try {
      const [caps, jobs] = await Promise.all([fetchCapabilities(), fetchRecentJobs()]);
      setCapabilities(caps);
      setHistory(jobs);
    } catch {
      // Backend may still be warming up
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Poll active job while queued/processing
  useEffect(() => {
    if (!activeJob || (activeJob.status !== "queued" && activeJob.status !== "processing")) {
      return;
    }
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const updated = await fetchJob(activeJob.id);
        setActiveJob(updated);
        if (updated.status === "completed" || updated.status === "failed") {
          if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
          fetchRecentJobs().then(setHistory).catch(() => {});
        }
      } catch {
        // Retry on transient error
      }
    }, 650);

    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, [activeJob?.id, activeJob?.status]);

  const handleSaveCloudSettings = (token: string, colabUrl: string, model: CloudModelId) => {
    setReplicateToken(token);
    setColabGpuUrl(colabUrl);
    setCloudModel(model);
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
    if (colabUrl) localStorage.setItem(COLAB_STORAGE_KEY, colabUrl);
    else localStorage.removeItem(COLAB_STORAGE_KEY);
    localStorage.setItem(CLOUD_MODEL_STORAGE_KEY, model);
  };

  const runJob = useCallback(
    async (
      targetFile: File | null,
      targetSettings: EnhancementSettings,
      fallbackJob: EnhanceJob | null
    ) => {
      setError(null);
      let uploadFile = targetFile;

      if (!uploadFile && fallbackJob?.input_url) {
        try {
          setIsSubmitting(true);
          const resp = await fetch(fallbackJob.input_url);
          const blob = await resp.blob();
          uploadFile = new File([blob], fallbackJob.original_filename, { type: blob.type });
          setFile(uploadFile);
        } catch {
          setIsSubmitting(false);
          setError("Could not reload original file. Please upload the file again.");
          return;
        }
      }

      if (!uploadFile) return;

      try {
        setIsSubmitting(true);
        const effectiveSettings: EnhancementSettings = {
          ...targetSettings,
          cloud_model: cloudModel,
          use_cloud_ai: targetSettings.use_cloud_ai || Boolean(replicateToken.trim()),
        };
        const job = await startEnhancement(
          uploadFile,
          effectiveSettings,
          replicateToken.trim() || undefined,
          colabGpuUrl.trim() || undefined
        );
        setActiveJob(job);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Enhancement failed");
      } finally {
        setIsSubmitting(false);
      }
    },
    [replicateToken, colabGpuUrl, cloudModel]
  );

  // True 1-click Wink flow: picking or dropping a file IMMEDIATELY starts Auto Enhancement!
  const handleSelectFile = (picked: File, initialMode: EnhancementModeId = "auto") => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const detected = detectMediaType(picked);
    const objUrl = URL.createObjectURL(picked);

    const nextSettings: EnhancementSettings = {
      ...DEFAULT_SETTINGS,
      mode: initialMode,
      use_ai_upscale: detected === "photo",
    };

    setFile(picked);
    setPreviewUrl(objUrl);
    setMediaType(detected);
    setSettings(nextSettings);
    setActiveJob(null);
    setError(null);
    setInStudio(true);

    // Kick off enhancement automatically right away — zero extra clicks!
    void runJob(picked, nextSettings, null);
  };

  const handleRunEnhance = (overrideSettings?: EnhancementSettings) => {
    void runJob(file, overrideSettings || settings, activeJob);
  };

  const handleSelectHistoryJob = (job: EnhanceJob) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setMediaType(job.media_type);
    setSettings({ ...DEFAULT_SETTINGS, ...job.settings });
    setActiveJob(job);
    setError(job.error);
    setInStudio(true);
  };

  const handleDeleteJob = async (jobId: string) => {
    await deleteJob(jobId);
    setHistory((prev) => prev.filter((j) => j.id !== jobId));
    if (activeJob?.id === jobId) {
      setActiveJob(null);
      if (!file) setInStudio(false);
    }
  };

  return (
    <div className="min-h-screen aurora-bg text-white flex flex-col">
      {/* Floating corner icons only — no top header bar */}
      {!inStudio && (
        <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              fetchRecentJobs().then(setHistory).catch(() => {});
              setHistoryOpen(true);
            }}
            className="relative p-2.5 rounded-full bg-[#0d101b]/70 hover:bg-white/15 backdrop-blur-md border border-white/12 text-white/85 transition"
            title="Saved"
          >
            <History className="w-4 h-4" />
            {history.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#f43f5e]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              fetchCapabilities().then(setCapabilities).catch(() => {});
              setSettingsOpen(true);
            }}
            className="p-2.5 rounded-full bg-[#0d101b]/70 hover:bg-white/15 backdrop-blur-md border border-white/12 text-white/85 transition"
            title="iPhone & Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1">
        {inStudio ? (
          <StudioWorkspace
            capabilities={capabilities}
            file={file}
            previewUrl={previewUrl}
            mediaType={mediaType}
            settings={settings}
            activeJob={activeJob}
            isSubmitting={isSubmitting}
            error={error}
            hasCloudToken={Boolean(replicateToken.trim())}
            onChangeSettings={setSettings}
            onChangeFile={(picked) => handleSelectFile(picked, "auto")}
            onRunEnhance={handleRunEnhance}
            onBackHome={() => setInStudio(false)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <HomeDashboard capabilities={capabilities} onSelectFile={handleSelectFile} />
        )}
      </div>

      <HistoryDrawer
        open={historyOpen}
        jobs={history}
        onClose={() => setHistoryOpen(false)}
        onSelectJob={handleSelectHistoryJob}
        onDeleteJob={handleDeleteJob}
      />

      <SettingsModal
        open={settingsOpen}
        capabilities={capabilities}
        replicateToken={replicateToken}
        colabGpuUrl={colabGpuUrl}
        cloudModel={cloudModel}
        onSaveCloudSettings={handleSaveCloudSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
};

export default App;
