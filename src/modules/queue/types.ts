import type { VideoSearchResult } from "@/modules/search";

/** A queued video keeps the search metadata so the queue can be rendered offline after a restart. */
export type QueuedVideo = VideoSearchResult;
