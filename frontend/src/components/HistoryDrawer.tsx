import React from "react";
import { Download, Film, Image as ImageIcon, Trash2, X } from "lucide-react";
import type { EnhanceJob } from "../types";

interface HistoryDrawerProps {
  open: boolean;
  jobs: EnhanceJob[];
  onClose: () => void;
  onSelectJob: (job: EnhanceJob) => void;
  onDeleteJob: (jobId: string) => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  open,
  jobs,
  onClose,
  onSelectJob,
  onDeleteJob,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-zinc-950 border-l border-zinc-800 h-full flex flex-col shadow-2xl">
        <div className="px-5 h-16 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-base text-white">Enhancement History</h2>
            <p className="text-xs text-zinc-400">{jobs.length} recent items saved locally</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {jobs.length === 0 ? (
            <div className="text-center py-16 text-sm text-zinc-500">
              No enhancements yet. Enhance a photo or video to see it here!
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => {
                  onSelectJob(job);
                  onClose();
                }}
                className="group cursor-pointer flex items-center gap-3 p-3 rounded-2xl bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800 hover:border-violet-500/40 transition"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 shrink-0 flex items-center justify-center">
                  {job.media_type === "photo" ? (
                    <img
                      src={job.output_url || job.input_url}
                      alt={job.original_filename}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-6 h-6 text-cyan-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {job.media_type === "photo" ? (
                      <ImageIcon className="w-3 h-3 text-violet-400 shrink-0" />
                    ) : (
                      <Film className="w-3 h-3 text-cyan-400 shrink-0" />
                    )}
                    <p className="text-xs font-semibold text-zinc-100 truncate">
                      {job.original_filename}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400">
                    <span className="capitalize text-violet-300">
                      {job.settings.mode.replace("_", " ")}
                    </span>
                    <span>·</span>
                    <span
                      className={
                        job.status === "completed"
                          ? "text-emerald-400"
                          : job.status === "failed"
                          ? "text-red-400"
                          : "text-amber-400"
                      }
                    >
                      {job.status}
                    </span>
                  </div>
                  {job.output_meta?.width && (
                    <p className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                      {job.input_meta?.width}×{job.input_meta?.height} → {job.output_meta.width}×
                      {job.output_meta.height}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  {job.output_url && (
                    <a
                      href={job.output_url}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-zinc-300 transition"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteJob(job.id);
                    }}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-red-500/20 hover:text-red-300 text-zinc-400 transition"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
