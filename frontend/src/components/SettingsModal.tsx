import React, { useState } from "react";
import { Check, Cloud, Copy, Cpu, Smartphone, X } from "lucide-react";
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
      // ignore clipboard errors on insecure origins
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-[28px] bg-white border border-slate-200/80 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-slate-900">
            iPhone 11 Access & Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* iPhone 11 Wi-Fi Access */}
          <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200/70 space-y-2.5">
            <div className="flex items-center gap-2 text-sky-700 font-semibold text-sm">
              <Smartphone className="w-4 h-4" />
              <span>Use Eyesthetic on Your iPhone 11</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Join the <strong>same Wi-Fi</strong> as this laptop, open Safari on your iPhone, and
              visit the link below. Tap <strong>Share → Add to Home Screen</strong> so it opens like
              a native iPhone app.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-xl bg-white border border-sky-200 text-xs text-slate-800 font-mono truncate">
                {lanUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-sky-600 text-white font-semibold text-xs flex items-center gap-1.5 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          {/* Local Engine Status */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
              <Cpu className="w-4 h-4 text-emerald-600" />
              <span>Local Enhancement Engine</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200/80">
                <div className="text-slate-400 text-[11px]">GPU Device</div>
                <div className="text-slate-800 font-medium truncate mt-0.5">
                  {capabilities?.gpu_name || "Detecting..."}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200/80">
                <div className="text-slate-400 text-[11px]">Neural AI</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    capabilities?.realesrgan_available ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {capabilities?.realesrgan_available ? "Ready (Vulkan GPU)" : "Not Installed"}
                </div>
              </div>
            </div>
          </div>

          {/* Optional Cloud GPU Key */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2.5">
            <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
              <Cloud className="w-4 h-4 text-indigo-500" />
              <span>Turbo Cloud GPU (Optional Replicate Key)</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Eyesthetic runs 100% free locally by default. Optionally paste a Replicate token to
              unlock cloud GPU processing for long 4K videos (stored only in your browser).
            </p>
            <input
              type="password"
              placeholder="r8_xxxxxxxxxxxxxxxxxxxxxxxx"
              value={draftToken}
              onChange={(e) => setDraftToken(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-indigo-500 outline-none text-xs font-mono text-slate-800"
            />
            <div className="flex justify-end gap-2 pt-1">
              {draftToken && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftToken("");
                    onSaveToken("");
                  }}
                  className="px-3.5 py-2 rounded-full bg-slate-200 hover:bg-slate-300 text-xs font-medium text-slate-700"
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
                className="px-5 py-2 rounded-full bg-slate-900 hover:bg-indigo-600 text-xs font-semibold text-white transition"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
