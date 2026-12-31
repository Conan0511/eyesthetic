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
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#0e121f] border border-white/12 shadow-2xl overflow-hidden">
        <div className="px-6 h-16 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white">iPhone & Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">Open on iPhone 11</h3>
            <p className="text-sm text-white/65">
              Open this link in Safari on the same Wi-Fi, then tap{" "}
              <strong className="text-white">Add to Home Screen</strong>.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white truncate">
                {lanUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-xl coral-btn text-white text-sm font-semibold inline-flex items-center gap-1.5 transition"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied" : "Copy"}</span>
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
