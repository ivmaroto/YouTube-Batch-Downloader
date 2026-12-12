import { create } from "zustand";

import { cancelDownload, cancelQueue, processQueue, toDownloadFailure } from "./api";
import type {
  DownloadableVideo,
  DownloadFailure,
  DownloadOptions,
  DownloadState,
  DownloadStatusEvent,
  FinishedDownloadState,
  SessionHistoryEntry,
} from "./types";

const PENDING: DownloadState = { status: "pending" };

interface DownloadStoreState {
  /** Download state of each video processed during this session, by video id. */
  states: Partial<Record<string, DownloadState>>;
  /** Videos that finished during this session, newest first. */
  history: SessionHistoryEntry[];
  /** Titles of the videos sent to the backend, so the history survives removing them from the queue. */
  titles: Partial<Record<string, string>>;
  isProcessing: boolean;
  /** Why the last attempt to start processing was rejected, if it was. */
  startError: DownloadFailure | null;
  start: (videos: readonly DownloadableVideo[], options: DownloadOptions) => Promise<void>;
  cancel: (videoId: string) => void;
  cancelAll: () => void;
  applyStatus: (event: DownloadStatusEvent) => void;
  finish: () => void;
}

export const useDownloadStore = create<DownloadStoreState>()((set, get) => ({
  states: {},
  history: [],
  titles: {},
  isProcessing: false,
  startError: null,
  start: async (videos, options) => {
    if (get().isProcessing || videos.length === 0) {
      return;
    }
    const previousStates = get().states;
    set((current) => ({
      isProcessing: true,
      startError: null,
      states: { ...previousStates, ...Object.fromEntries(videos.map(({ id }) => [id, PENDING])) },
      titles: {
        ...current.titles,
        ...Object.fromEntries(videos.map(({ id, title }) => [id, title])),
      },
    }));
    try {
      await processQueue(
        videos.map(({ id }) => id),
        options,
      );
    } catch (error) {
      set({ isProcessing: false, states: previousStates, startError: toDownloadFailure(error) });
    }
  },
  cancel: (videoId) => {
    cancelDownload(videoId).catch(logCancelError);
  },
  cancelAll: () => {
    cancelQueue().catch(logCancelError);
  },
  applyStatus: ({ videoId, ...state }) => {
    set((current) => ({
      states: { ...current.states, [videoId]: state },
      history: isFinished(state)
        ? [
            {
              videoId,
              title: current.titles[videoId] ?? videoId,
              finishedAt: Date.now(),
              ...state,
            },
            ...current.history,
          ]
        : current.history,
    }));
  },
  finish: () => {
    set({ isProcessing: false });
  },
}));

/** Videos that still need to be downloaded: never processed, or failed or cancelled last time. */
export function selectVideosToDownload<T extends DownloadableVideo>(
  videos: readonly T[],
  states: DownloadStoreState["states"],
): T[] {
  return videos.filter(({ id }) => states[id]?.status !== "completed");
}

export function isFinished(state: DownloadState): state is FinishedDownloadState {
  return state.status === "completed" || state.status === "failed" || state.status === "cancelled";
}

function logCancelError(error: unknown): void {
  // The backend command cannot fail; this only happens if the app is shutting down.
  console.error("Could not cancel the download.", error);
}
