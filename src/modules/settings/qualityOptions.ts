import type { QualityOption, VideoQuality } from "./types";

export const DEFAULT_QUALITY: VideoQuality = "1080p";

export const QUALITY_OPTIONS: readonly QualityOption[] = [
  {
    value: "best",
    label: "Best available",
    description: "Up to 4K. Very high qualities are saved as MKV instead of MP4.",
  },
  {
    value: "1080p",
    label: "1080p (Full HD) · MP4",
    description: "Great quality that plays on any device.",
  },
  {
    value: "720p",
    label: "720p (HD) · MP4",
    description: "Smaller files, good for laptops and phones.",
  },
  {
    value: "480p",
    label: "480p · MP4",
    description: "The smallest files, for slow connections or little disk space.",
  },
];

export function isVideoQuality(value: unknown): value is VideoQuality {
  return QUALITY_OPTIONS.some((option) => option.value === value);
}
