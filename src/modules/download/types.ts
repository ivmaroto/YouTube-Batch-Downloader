import type { VideoQuality } from "@/modules/settings";

/** Mirrors `DownloadError::kind` in `src-tauri/src/download/error.rs`. */
export type DownloadErrorKind =
  | "alreadyRunning"
  | "destinationUnavailable"
  | "invalidVideo"
  | "engineUnavailable"
  | "offline"
  | "diskFull"
  | "videoUnavailable"
  | "failed";

export interface DownloadError {
  kind: DownloadErrorKind;
  message: string;
}

/** Mirrors `DownloadProgress` in `src-tauri/src/download/progress.rs`. */
export interface DownloadProgress {
  /** Videos above 720p are downloaded as separate video and audio streams. */
  stream: "video" | "audio";
  /** `null` when YouTube does not report the size. */
  percent: number | null;
  bytesPerSecond: number | null;
  etaSeconds: number | null;
}

/** Mirrors `DownloadStatusEvent` in `src-tauri/src/download/events.rs`. */
export type DownloadStatusEvent = { videoId: string } & (
  | { status: "downloading"; progress: DownloadProgress | null }
  | { status: "processing" }
  | { status: "completed"; filePath: string | null }
  | { status: "failed"; error: DownloadError }
  | { status: "cancelled" }
);

type WithoutVideoId<T> = T extends unknown ? Omit<T, "videoId"> : never;

/** State of one video while the queue is processed. `pending` only exists in the frontend. */
export type DownloadState = { status: "pending" } | WithoutVideoId<DownloadStatusEvent>;

/** A state after which the video is no longer being processed. */
export type FinishedDownloadState = Extract<
  DownloadState,
  { status: "completed" | "failed" | "cancelled" }
>;

/** A video that finished processing during this session, successfully or not. */
export type SessionHistoryEntry = {
  videoId: string;
  title: string;
  /** Milliseconds since the epoch. */
  finishedAt: number;
} & FinishedDownloadState;

/** How the videos of a queue run are downloaded. */
export interface DownloadOptions {
  quality: VideoQuality;
  /** Absolute path of the destination folder, or `null` for the user's Downloads folder. */
  destination: string | null;
}

/** The minimum the download module needs to know about a queued video. */
export interface DownloadableVideo {
  id: string;
  title: string;
}

export class DownloadFailure extends Error {
  readonly kind: DownloadErrorKind;

  constructor({ kind, message }: DownloadError) {
    super(message);
    this.name = "DownloadFailure";
    this.kind = kind;
  }
}
