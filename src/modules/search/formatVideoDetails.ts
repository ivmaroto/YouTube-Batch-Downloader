import { formatDuration } from "@/shared/formatDuration";

import type { VideoSearchResult } from "./types";

/** Formats the secondary line of a video, e.g. `Channel · 3:45`. */
export function formatVideoDetails(video: Pick<VideoSearchResult, "channel" | "durationSeconds">) {
  const duration = video.durationSeconds === null ? null : formatDuration(video.durationSeconds);
  return [video.channel, duration].filter((detail) => detail !== null).join(" · ");
}
