import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { createTauriStorage } from "@/shared/tauriStorage";
import type { QueuedVideo } from "./types";

interface QueueState {
  items: QueuedVideo[];
  /** Ignores videos that are already queued. */
  add: (video: QueuedVideo) => void;
  /** Adds several videos in one update, in order, ignoring the ones already queued. */
  addMany: (videos: readonly QueuedVideo[]) => void;
  remove: (videoId: string) => void;
  clear: () => void;
}

type PersistedQueue = Pick<QueueState, "items">;

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (video) => {
        get().addMany([video]);
      },
      addMany: (videos) => {
        set((state) => {
          const queuedIds = new Set(state.items.map((item) => item.id));
          const newVideos = videos.filter(({ id }) => {
            const isNew = !queuedIds.has(id);
            queuedIds.add(id);
            return isNew;
          });
          return newVideos.length > 0 ? { items: [...state.items, ...newVideos] } : state;
        });
      },
      remove: (videoId) => {
        set((state) => ({ items: state.items.filter((item) => item.id !== videoId) }));
      },
      clear: () => {
        set({ items: [] });
      },
    }),
    {
      name: "queue",
      version: 1,
      storage: createTauriStorage<PersistedQueue>("queue.json"),
      partialize: ({ items }) => ({ items }),
      // The file can be edited or corrupted outside the app: start empty rather than crash.
      merge: (persisted, current) =>
        isPersistedQueue(persisted) ? { ...current, items: persisted.items } : current,
    },
  ),
);

export function useQueuedIds(): ReadonlySet<string> {
  const items = useQueueStore((state) => state.items);
  return useMemo(() => new Set(items.map((item) => item.id)), [items]);
}

function isPersistedQueue(value: unknown): value is PersistedQueue {
  return (
    typeof value === "object" &&
    value !== null &&
    "items" in value &&
    Array.isArray(value.items) &&
    value.items.every(isQueuedVideo)
  );
}

function isQueuedVideo(value: unknown): value is QueuedVideo {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const video = value as Record<string, unknown>;
  return (
    typeof video.id === "string" &&
    typeof video.title === "string" &&
    typeof video.url === "string" &&
    typeof video.thumbnailUrl === "string" &&
    (video.channel === null || typeof video.channel === "string") &&
    (video.durationSeconds === null || typeof video.durationSeconds === "number")
  );
}
