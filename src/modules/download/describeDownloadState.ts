import { formatDuration } from "@/shared/formatDuration";

import type { DownloadProgress, DownloadState } from "./types";

const [BASE_RATE_UNIT, ...LARGER_RATE_UNITS] = ["B/s", "KB/s", "MB/s", "GB/s"] as const;

/** One line describing the state of a video, such as `Downloading video · 45% · 3.2 MB/s`. */
export function describeDownloadState(state: DownloadState): string {
  switch (state.status) {
    case "pending":
      return "Waiting…";
    case "downloading":
      return state.progress ? describeProgress(state.progress) : "Starting…";
    case "processing":
      return "Merging video and audio…";
    case "completed":
      return "Done";
    case "failed":
      return `Failed · ${state.error.message}`;
    case "cancelled":
      return "Cancelled";
  }
}

function describeProgress({ stream, percent, bytesPerSecond, etaSeconds }: DownloadProgress) {
  return [
    `Downloading ${stream}`,
    percent === null ? null : `${String(Math.floor(percent))}%`,
    bytesPerSecond === null ? null : formatTransferRate(bytesPerSecond),
    etaSeconds === null ? null : `${formatDuration(etaSeconds)} left`,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

/** Formats a speed in bytes per second with 1024-based units, as Windows Explorer does. */
export function formatTransferRate(bytesPerSecond: number): string {
  let value = bytesPerSecond;
  let unit: string = BASE_RATE_UNIT;
  for (const largerUnit of LARGER_RATE_UNITS) {
    if (value < 1024) {
      break;
    }
    value /= 1024;
    unit = largerUnit;
  }
  const digits = unit === BASE_RATE_UNIT || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits)} ${unit}`;
}
