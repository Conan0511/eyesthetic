import React, { useState } from "react";
import { Check, Copy, ExternalLink, Globe, Sparkles, Wifi, X, Zap } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Capabilities, CloudModelId } from "../types";

const COLAB_NOTEBOOK_URL =
  "https://colab.research.google.com/github/Conan0511/eyesthetic/blob/main/colab/Eyesthetic_Free_GPU_Server.ipynb";

interface SettingsModalProps {
  open: boolean;
  capabilities: Capabilities | null;
  replicateToken: string;
  colabGpuUrl: string;
  cloudModel: CloudModelId;
  onSaveCloudSettings: (token: string, colabUrl: string, model: CloudModelId) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  capabilities,
  replicateToken,
  colabGpuUrl,
  cloudModel,
  onSaveCloudSettings,
  onClose,
}) => {
  const [draftToken, setDraftToken] = useState(replicateToken);
  const [draftColabUrl, setDraftColabUrl] = useState(colabGpuUrl);
  const [draftModel, setDraftModel] = useState<CloudModelId>(cloudModel);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [qrMode, setQrMode] = useState<"public" | "lan">("public");

  if (!open) return null;

  const publicUrl = capabilities?.public_url || null;
  const lanUrl = capabilities?.lan_url || "http://localhost:8005";
  const activeUrl = publicUrl && qrMode === "public" ? publicUrl : lanUrl;

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#0e121f] border border-white/12 shadow-2xl overflow-hidden">
        <div className="px-6 h-16 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white">iPhone &amp; GPU AI</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Scannable QR Code for iPhone Camera */}
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="p-4 rounded-2xl bg-white shadow-xl">
              <QRCodeSVG value={activeUrl} size={164} level="M" />
            </div>

            {publicUrl && (
              <div className="inline-flex p-1 rounded-full bg-white/[0.06] border border-white/10">
                <button
                  type="button"
                  onClick={() => setQrMode("public")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    qrMode === "public" ? "bg-white text-[#0d101b]" : "text-white/70"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>HTTPS Anywhere</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode("lan")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    qrMode === "lan" ? "bg-white text-[#0d101b]" : "text-white/70"
                  }`}
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Same Wi-Fi</span>
                </button>
              </div>
            )}

            <div className="w-full flex items-center gap-2">
              <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white truncate text-left">
                {activeUrl}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(activeUrl)}
                className="px-4 py-2.5 rounded-xl coral-btn text-white text-xs font-semibold inline-flex items-center gap-1.5 transition shrink-0"
              >
                {copiedUrl === activeUrl ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedUrl === activeUrl ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          {/* Free Google Colab NVIDIA T4 GPU */}
          <div className="pt-5 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-[#fb923c]" />
                <span>Free Google Colab GPU</span>
              </h3>
              <a
                href={COLAB_NOTEBOOK_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#fb7185] hover:underline"
              >
                <span>Open Colab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              type="url"
              placeholder="Paste Colab https://...trycloudflare.com link"
              value={draftColabUrl}
              onChange={(e) => setDraftColabUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-[#fb7185] outline-none text-sm text-white"
            />
          </div>

          {/* Optional Replicate Topaz / Real-ESRGAN API */}
          <div className="pt-5 border-t border-white/10 space-y-3">
            <h3 className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#c084fc]" />
              <span>Replicate Cloud AI (Topaz HD)</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraftModel("topaz")}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                  draftModel === "topaz"
                    ? "bg-white text-[#0d101b] border-white"
                    : "bg-white/[0.05] text-white/75 border-white/10 hover:bg-white/10"
                }`}
              >
                Topaz HD (Best)
              </button>
              <button
                type="button"
                onClick={() => setDraftModel("realesrgan")}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                  draftModel === "realesrgan"
                    ? "bg-white text-[#0d101b] border-white"
                    : "bg-white/[0.05] text-white/75 border-white/10 hover:bg-white/10"
                }`}
              >
                Real-ESRGAN + Face
              </button>
            </div>
            <input
              type="password"
              placeholder="Replicate API key (r8_...)"
              value={draftToken}
              onChange={(e) => setDraftToken(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-[#fb7185] outline-none text-sm text-white"
            />

            <div className="flex justify-end gap-2 pt-2">
              {(draftToken || draftColabUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftToken("");
                    setDraftColabUrl("");
                    onSaveCloudSettings("", "", draftModel);
                  }}
                  className="px-4 py-2 rounded-full text-sm text-white/65 hover:bg-white/10"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSaveCloudSettings(draftToken.trim(), draftColabUrl.trim(), draftModel);
                  onClose();
                }}
                className="px-5 py-2 rounded-full coral-btn text-sm font-semibold text-white transition"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
