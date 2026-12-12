import type { VideoSearchResult } from "@/modules/search";

/** A queued video keeps the search metadata so the queue can be rendered offline after a restart. */
export type QueuedVideo = VideoSearchResult;

/** Props of the optional per-video status slot rendered by the queue. */
export interface QueueItemStatusProps {
  videoId: string;
}
