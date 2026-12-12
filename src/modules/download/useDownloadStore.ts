import { create } from "zustand";

import { processQueue, toDownloadFailure } from "./api";
import type { DownloadFailure, DownloadState, DownloadStatusEvent } from "./types";

const PENDING: DownloadState = { status: "pending" };

interface DownloadStoreState {
  /** Download state of each video processed during this session, by video id. */
  states: Partial<Record<string, DownloadState>>;
  isProcessing: boolean;
  /** Why the last attempt to start processing was rejected, if it was. */
  startError: DownloadFailure | null;
  start: (videoIds: string[]) => Promise<void>;
  applyStatus: (event: DownloadStatusEvent) => void;
  finish: () => void;
}

export const useDownloadStore = create<DownloadStoreState>()((set, get) => ({
  states: {},
  isProcessing: false,
  startError: null,
  start: async (videoIds) => {
    if (get().isProcessing || videoIds.length === 0) {
      return;
    }
    const previousStates = get().states;
    set({
      isProcessing: true,
      startError: null,
      states: { ...previousStates, ...Object.fromEntries(videoIds.map((id) => [id, PENDING])) },
    });
    try {
      await processQueue(videoIds);
    } catch (error) {
      set({ isProcessing: false, states: previousStates, startError: toDownloadFailure(error) });
    }
  },
  applyStatus: ({ videoId, ...state }) => {
    set((current) => ({ states: { ...current.states, [videoId]: state } }));
  },
  finish: () => {
    set({ isProcessing: false });
  },
}));

/** Videos that still need to be downloaded: never processed, or failed last time. */
export function selectVideosToDownload(
  videoIds: readonly string[],
  states: DownloadStoreState["states"],
): string[] {
  return videoIds.filter((id) => states[id]?.status !== "completed");
}
