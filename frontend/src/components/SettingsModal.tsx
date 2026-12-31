import React, { useState } from "react";
import { Check, Copy, X } from "lucide-react";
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
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const lanUrl = capabilities?.lan_url || "http://localhost:5173";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(lanUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#eae9e5] shadow-2xl overflow-hidden">
        <div className="px-6 h-14 border-b border-[#eae9e5] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0d0d0d]">iPhone Access & Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#f3f2ef] text-[#555555]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* iPhone Wi-Fi Link */}
          <div className="space-y-2.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8a8a8a]">
              Open on iPhone 11 (Same Wi-Fi)
            </span>
            <p className="text-xs text-[#555555] leading-relaxed">
              Open Safari on your iPhone and go to this link. Tap{" "}
              <strong className="text-[#0d0d0d]">Share → Add to Home Screen</strong> to use
              Eyesthetic full-screen.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-[#f7f6f3] border border-[#eae9e5] font-mono-tech text-xs text-[#0d0d0d] truncate">
                {lanUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-lg bg-[#0d0d0d] hover:bg-[#2a2a2a] text-white text-xs font-medium inline-flex items-center gap-1.5 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          {/* Local Hardware Specs */}
          <div className="pt-5 border-t border-[#eae9e5] space-y-2.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8a8a8a]">
              Local Engine
            </span>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#faf9f7] border border-[#eae9e5]">
                <div className="text-[10px] text-[#8a8a8a]">GPU</div>
                <div className="text-[#0d0d0d] font-medium truncate mt-0.5">
                  {capabilities?.gpu_name || "Detecting..."}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#faf9f7] border border-[#eae9e5]">
                <div className="text-[10px] text-[#8a8a8a]">Neural AI</div>
                <div className="text-[#0d0d0d] font-medium mt-0.5">
                  {capabilities?.realesrgan_available ? "Vulkan Ready" : "Not Installed"}
                </div>
              </div>
            </div>
          </div>

          {/* Optional Cloud Key */}
          <div className="pt-5 border-t border-[#eae9e5] space-y-2.5">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8a8a8a]">
              Optional Replicate API Key
            </span>
            <p className="text-xs text-[#666666]">
              Only needed if you want cloud GPU processing for long 4K videos. Stored locally in
              your browser.
            </p>
            <input
              type="password"
              placeholder="r8_xxxxxxxxxxxxxxxxxxxxxxxx"
              value={draftToken}
              onChange={(e) => setDraftToken(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#faf9f7] border border-[#e5e4e0] focus:border-[#0d0d0d] outline-none font-mono-tech text-xs text-[#0d0d0d]"
            />
            <div className="flex justify-end gap-2 pt-1">
              {draftToken && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftToken("");
                    onSaveToken("");
                  }}
                  className="px-3.5 py-2 rounded-full text-xs font-medium text-[#666666] hover:bg-[#f3f2ef]"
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
                className="px-5 py-2 rounded-full bg-[#0d0d0d] hover:bg-[#2a2a2a] text-xs font-medium text-white transition"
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
