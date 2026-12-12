/** Mirrors `VideoQuality` in `src-tauri/src/download/quality.rs`. */
export type VideoQuality = "best" | "1080p" | "720p" | "480p";

export interface DownloadSettings {
  quality: VideoQuality;
  /** Absolute path chosen by the user, or `null` for their Downloads folder. */
  downloadFolder: string | null;
}

export interface QualityOption {
  value: VideoQuality;
  label: string;
  /** Shown under the selector to explain what the option implies. */
  description: string;
}
