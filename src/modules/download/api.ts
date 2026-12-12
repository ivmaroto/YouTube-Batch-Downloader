import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWindow, UserAttentionType } from "@tauri-apps/api/window";

import {
  DownloadFailure,
  type DownloadError,
  type DownloadOptions,
  type DownloadStatusEvent,
} from "./types";

/** Event names emitted by `src-tauri/src/download/events.rs`. */
const STATUS_EVENT = "download-status";
const FINISHED_EVENT = "download-finished";

/** Starts processing the given videos in order. Resolves as soon as the backend accepts them. */
export async function processQueue(
  videoIds: string[],
  { quality, destination }: DownloadOptions,
): Promise<void> {
  try {
    await invoke("process_queue", { videoIds, quality, destination });
  } catch (error) {
    throw toDownloadFailure(error);
  }
}

/** Cancels one video, whether it is downloading or still waiting its turn. */
export async function cancelDownload(videoId: string): Promise<void> {
  await invoke("cancel_download", { videoId });
}

/** Cancels every video of the queue being processed. */
export async function cancelQueue(): Promise<void> {
  await invoke("cancel_queue");
}

interface DownloadEventHandlers {
  onStatus: (event: DownloadStatusEvent) => void;
  onFinished: () => void;
}

export async function listenToDownloadEvents({
  onStatus,
  onFinished,
}: DownloadEventHandlers): Promise<UnlistenFn> {
  const unlisteners = await Promise.all([
    listen<DownloadStatusEvent>(STATUS_EVENT, (event) => {
      onStatus(event.payload);
    }),
    listen(FINISHED_EVENT, onFinished),
  ]);
  return () => {
    unlisteners.forEach((unlisten) => {
      unlisten();
    });
  };
}

/** Flashes the taskbar button when the queue finishes while the user is in another app. */
export async function requestAttentionIfInBackground(): Promise<void> {
  const window = getCurrentWindow();
  if (!(await window.isFocused())) {
    await window.requestUserAttention(UserAttentionType.Informational);
  }
}

export function toDownloadFailure(error: unknown): DownloadFailure {
  if (error instanceof DownloadFailure) {
    return error;
  }
  if (isDownloadError(error)) {
    return new DownloadFailure(error);
  }
  const message = error instanceof Error ? error.message : String(error);
  return new DownloadFailure({ kind: "failed", message });
}

function isDownloadError(value: unknown): value is DownloadError {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    "message" in value &&
    typeof value.kind === "string" &&
    typeof value.message === "string"
  );
}
