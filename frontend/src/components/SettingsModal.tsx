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
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-zinc-950 border border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="font-semibold text-base text-white">Engine & iPhone 11 Access</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* iPhone 11 Wi-Fi Access */}
          <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-300 font-semibold text-sm">
              <Smartphone className="w-4 h-4" />
              <span>Use Eyesthetic on Your iPhone 11</span>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Connect your iPhone 11 to the <strong>same Wi-Fi</strong> as this Linux PC, open
              Safari, and visit the address below. Tap{" "}
              <strong>Share → Add to Home Screen</strong> so it works like a native iPhone app!
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-cyan-200 font-mono truncate">
                {lanUrl}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-semibold text-xs flex items-center gap-1.5 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          {/* Local Hardware Diagnostics */}
          <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 text-zinc-100 font-semibold text-sm">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <span>Local Enhancement Engine</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-zinc-500 text-[11px]">GPU Device</div>
                <div className="text-zinc-200 font-medium truncate mt-0.5">
                  {capabilities?.gpu_name || "Detecting..."}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="text-zinc-500 text-[11px]">Real-ESRGAN AI</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    capabilities?.realesrgan_available ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {capabilities?.realesrgan_available ? "Installed (Vulkan GPU)" : "Not Installed"}
                </div>
              </div>
            </div>
          </div>

          {/* Optional Cloud AI API Key */}
          <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
            <div className="flex items-center gap-2 text-zinc-100 font-semibold text-sm">
              <Cloud className="w-4 h-4 text-violet-400" />
              <span>Turbo Cloud GPU (Optional Replicate API)</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Eyesthetic runs 100% free locally by default. If you ever want heavy cloud 4K AI
              video & GFPGAN face restoration in seconds, paste a Replicate API token below (saved
              only in your browser).
            </p>
            <input
              type="password"
              placeholder="r8_xxxxxxxxxxxxxxxxxxxxxxxx"
              value={draftToken}
              onChange={(e) => setDraftToken(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-violet-500 outline-none text-xs font-mono text-zinc-100"
            />
            <div className="flex justify-end gap-2 pt-1">
              {draftToken && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftToken("");
                    onSaveToken("");
                  }}
                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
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
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition"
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
