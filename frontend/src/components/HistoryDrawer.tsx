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
      <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-2xl border-l border-slate-200/80 h-full flex flex-col shadow-2xl">
        <div className="px-5 h-16 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">Saved Enhancements</h2>
            <p className="text-xs text-slate-400">{jobs.length} recent items stored locally</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {jobs.length === 0 ? (
            <div className="text-center py-20 text-sm text-slate-400">
              No enhancements yet. Upload a photo or video to see it here!
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => {
                  onSelectJob(job);
                  onClose();
                }}
                className="group cursor-pointer flex items-center gap-3 p-3 rounded-2xl bg-slate-50/80 hover:bg-white border border-slate-200/70 hover:border-indigo-300 hover:shadow-sm transition"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/80 shrink-0 flex items-center justify-center">
                  {job.media_type === "photo" ? (
                    <img
                      src={job.output_url || job.input_url}
                      alt={job.original_filename}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-6 h-6 text-sky-500" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {job.media_type === "photo" ? (
                      <ImageIcon className="w-3 h-3 text-indigo-500 shrink-0" />
                    ) : (
                      <Film className="w-3 h-3 text-sky-500 shrink-0" />
                    )}
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {job.original_filename}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                    <span className="capitalize font-medium text-indigo-600">
                      {job.settings.mode.replace("_", " ")}
                    </span>
                    <span>·</span>
                    <span
                      className={
                        job.status === "completed"
                          ? "text-emerald-600 font-medium"
                          : job.status === "failed"
                          ? "text-rose-600 font-medium"
                          : "text-amber-600 font-medium"
                      }
                    >
                      {job.status}
                    </span>
                  </div>
                  {job.output_meta?.width && (
                    <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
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
                      className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-600 transition"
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
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-400 transition"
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
