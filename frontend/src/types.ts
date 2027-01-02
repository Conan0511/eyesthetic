export type MediaType = "photo" | "video";

export type EnhancementModeId =
  | "auto"
  | "dped"
  | "ai_uhd"
  | "portrait"
  | "night"
  | "old_restore"
  | "denoise"
  | "color";

export type VideoResolution = "original" | "1080p" | "2k" | "4k";
export type PhotoScale = 1 | 2 | 4;
export type AiModelName = "realesrgan-x4plus" | "realesr-animevideov3" | "realesrgan-x4plus-anime";

export type CloudModelId = "topaz" | "realesrgan";
export type DpedVariant = "sony" | "iphone";

export interface EnhancementSettings {
  mode: EnhancementModeId;
  strength: number; // 0 - 100
  scale?: PhotoScale; // Optional override (Auto picks smart default)
  resolution?: VideoResolution; // Optional override (Auto picks smart default)
  use_ai_upscale: boolean;
  ai_model: AiModelName;
  dped_variant?: DpedVariant;
  fps_boost: boolean;
  use_cloud_ai: boolean;
  cloud_model?: CloudModelId;
  // Manual fine-tune overrides (inside Advanced)
  sharpness: number; // -50 to 100
  denoise: number; // 0 to 100
  brightness: number; // -50 to 50
  vibrance: number; // -50 to 100
}

export interface MediaMeta {
  width: number;
  height: number;
  original_width?: number;
  original_height?: number;
  duration?: number;
  fps?: number;
  file_size?: number;
  faces_detected?: number;
  ai_accelerated?: boolean;
  detected_mode?: string;
  auto_summary?: string | null;
  engine_used?: string;
}

export interface EnhanceJob {
  id: string;
  media_type: MediaType;
  original_filename: string;
  input_url: string;
  output_url: string | null;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  stage: string;
  engine_used: string | null;
  settings: EnhancementSettings;
  input_meta: MediaMeta;
  output_meta: MediaMeta | null;
  error: string | null;
  created_at: number;
  completed_at: number | null;
  duration_sec: number | null;
}

export interface ModeInfo {
  id: EnhancementModeId;
  name: string;
  badge: string;
  short: string;
  supports: MediaType[];
}

export interface Capabilities {
  app_name: string;
  realesrgan_available: boolean;
  dped_available?: boolean;
  ffmpeg_available: boolean;
  gpu_name: string;
  lan_ip: string;
  lan_url: string;
  public_url?: string | null;
  supported_photo_formats: string[];
  supported_video_formats: string[];
  modes: ModeInfo[];
}

export const DEFAULT_SETTINGS: EnhancementSettings = {
  mode: "auto",
  strength: 100,
  scale: undefined,
  resolution: undefined,
  use_ai_upscale: true,
  ai_model: "realesrgan-x4plus",
  dped_variant: "sony",
  fps_boost: false,
  use_cloud_ai: false,
  sharpness: 0,
  denoise: 0,
  brightness: 0,
  vibrance: 0,
};
