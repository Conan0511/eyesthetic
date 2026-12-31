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
      <div className="fixed inset-0 bg-black/25 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white border-l border-[#eae9e5] h-full flex flex-col shadow-2xl">
        <div className="px-6 h-14 border-b border-[#eae9e5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0d0d0d]">Library</h2>
            <span className="font-mono-tech text-[11px] text-[#8a8a8a]">{jobs.length}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#f3f2ef] text-[#555555]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {jobs.length === 0 ? (
            <div className="text-center py-24 text-xs text-[#8a8a8a]">
              Your enhanced photos and videos will appear here.
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                onClick={() => {
                  onSelectJob(job);
                  onClose();
                }}
                className="group cursor-pointer flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#f7f6f3] border border-transparent hover:border-[#eae9e5] transition"
              >
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#f3f2ef] border border-[#eae9e5] shrink-0 flex items-center justify-center">
                  {job.media_type === "photo" ? (
                    <img
                      src={job.output_url || job.input_url}
                      alt={job.original_filename}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Film className="w-5 h-5 text-[#666666]" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#0d0d0d] truncate">
                    {job.original_filename}
                  </p>
                  <div className="flex items-center gap-2 mt-1 font-mono-tech text-[10px] uppercase tracking-[0.06em] text-[#8a8a8a]">
                    <span>{job.settings.mode.replace("_", " ")}</span>
                    {job.output_meta?.width && (
                      <>
                        <span>·</span>
                        <span>
                          {job.output_meta.width}×{job.output_meta.height}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {job.output_url && (
                    <a
                      href={job.output_url}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="p-1.5 rounded-full hover:bg-[#0d0d0d] hover:text-white text-[#666666] transition"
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
                    className="p-1.5 rounded-full hover:bg-red-50 hover:text-red-600 text-[#999999] transition"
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
