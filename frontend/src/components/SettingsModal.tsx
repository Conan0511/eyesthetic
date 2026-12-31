import React, { useState } from "react";
import { Check, Copy, Globe, Wifi, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { Capabilities } from "../types";

interface SettingsModalProps {
  open: boolean;
  capabilities: Capabilities | null;
  replicateToken: string;
  onSaveToken: (token: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  capabilities,
  replicateToken,
  onSaveToken,
  onClose,
}) => {
  const [draftToken, setDraftToken] = useState(replicateToken);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [qrMode, setQrMode] = useState<"public" | "lan">("public");

  if (!open) return null;

  const publicUrl = capabilities?.public_url || null;
  const lanUrl = capabilities?.lan_url || "http://localhost:5173";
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
          <h2 className="font-display text-base font-bold text-white">Open on iPhone</h2>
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
              <QRCodeSVG value={activeUrl} size={172} level="M" />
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

            <p className="text-sm text-white/70">
              Scan with your <strong className="text-white">iPhone Camera</strong>, open in Safari,
              then tap <strong className="text-white">Share → Add to Home Screen</strong>.
            </p>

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

          <div className="pt-5 border-t border-white/10 space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Cloud GPU Key (Optional)</h3>
            <input
              type="password"
              placeholder="Replicate API token"
              value={draftToken}
              onChange={(e) => setDraftToken(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-[#fb7185] outline-none text-sm text-white"
            />
            <div className="flex justify-end gap-2 pt-1">
              {draftToken && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftToken("");
                    onSaveToken("");
                  }}
                  className="px-4 py-2 rounded-full text-sm text-white/65 hover:bg-white/10"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSaveToken(draftToken.trim());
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
