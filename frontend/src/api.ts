import type { Capabilities, EnhanceJob, EnhancementSettings } from "./types";

export async function fetchCapabilities(): Promise<Capabilities> {
  const res = await fetch("/api/capabilities");
  if (!res.ok) throw new Error("Could not connect to Eyesthetic backend");
  return res.json();
}

export async function startEnhancement(
  file: File,
  settings: EnhancementSettings,
  replicateToken?: string,
  colabGpuUrl?: string
): Promise<EnhanceJob> {
  const form = new FormData();
  form.append("file", file);
  form.append("settings_json", JSON.stringify(settings));
  if (replicateToken && replicateToken.trim()) {
    form.append("replicate_token", replicateToken.trim());
  }
  if (colabGpuUrl && colabGpuUrl.trim()) {
    form.append("colab_gpu_url", colabGpuUrl.trim());
  }

  const res = await fetch("/api/enhance", {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || "Enhancement upload failed");
  }
  return res.json();
}

export async function fetchJob(jobId: string): Promise<EnhanceJob> {
  const res = await fetch(`/api/jobs/${jobId}`);
  if (!res.ok) throw new Error("Could not fetch job status");
  return res.json();
}

export async function fetchRecentJobs(): Promise<EnhanceJob[]> {
  const res = await fetch("/api/jobs?limit=30");
  if (!res.ok) return [];
  const data = await res.json();
  return data.jobs || [];
}

export async function deleteJob(jobId: string): Promise<void> {
  await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
}
