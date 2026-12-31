import React from "react";
import { Download, Film, Trash2, X } from "lucide-react";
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
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-[#0e121f] border-l border-white/10 h-full flex flex-col shadow-2xl">
        <div className="px-6 h-16 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white">Saved</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {jobs.length === 0 ? (
            <div className="text-center py-24 text-sm text-white/45">
              No saved items yet.
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => {
                  onSelectJob(job);
                  onClose();
                }}
                className="group cursor-pointer flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] transition"
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-black shrink-0 flex items-center justify-center">
                  {job.media_type === "photo" ? (
                    <img
                      src={job.output_url || job.input_url}
                      alt={job.original_filename}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-5 h-5 text-[#fb923c]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {job.original_filename}
                  </p>
                  <p className="text-xs text-[#fb7185] capitalize mt-0.5">
                    {job.settings.mode.replace("_", " ")}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {job.output_url && (
                    <a
                      href={job.output_url}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-full hover:bg-[#f43f5e] text-white/75 hover:text-white transition"
                      title="Save"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteJob(job.id);
                    }}
                    className="p-2 rounded-full hover:bg-rose-500/20 text-white/50 hover:text-rose-300 transition"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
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
