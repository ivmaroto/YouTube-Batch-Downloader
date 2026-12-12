/** Mirrors `DownloadError::kind` in `src-tauri/src/download/error.rs`. */
export type DownloadErrorKind =
  | "alreadyRunning"
  | "destinationUnavailable"
  | "invalidVideo"
  | "engineUnavailable"
  | "offline"
  | "failed";

export interface DownloadError {
  kind: DownloadErrorKind;
  message: string;
}

/** Mirrors `DownloadStatusEvent` in `src-tauri/src/download/events.rs`. */
export type DownloadStatusEvent = { videoId: string } & (
  | { status: "downloading" }
  | { status: "completed"; filePath: string | null }
  | { status: "failed"; error: DownloadError }
);

type WithoutVideoId<T> = T extends unknown ? Omit<T, "videoId"> : never;

/** State of one video while the queue is processed. `pending` only exists in the frontend. */
export type DownloadState = { status: "pending" } | WithoutVideoId<DownloadStatusEvent>;

export class DownloadFailure extends Error {
  readonly kind: DownloadErrorKind;

  constructor({ kind, message }: DownloadError) {
    super(message);
    this.name = "DownloadFailure";
    this.kind = kind;
  }
}
