import { beforeEach, describe, expect, it, vi } from "vitest";

import type { QueuedVideo } from "./types";
import { useQueueStore } from "./useQueueStore";

// In-memory stand-in for the JSON file managed by tauri-plugin-store.
const savedFile = vi.hoisted(() => new Map<string, unknown>());

vi.mock("@tauri-apps/plugin-store", () => ({
  load: () =>
    Promise.resolve({
      get: (key: string) => Promise.resolve(savedFile.get(key)),
      set: (key: string, value: unknown) => {
        savedFile.set(key, value);
        return Promise.resolve();
      },
      delete: (key: string) => Promise.resolve(savedFile.delete(key)),
      save: () => Promise.resolve(),
    }),
}));

function video(id: string): QueuedVideo {
  return {
    id,
    title: `Video ${id}`,
    channel: "Channel",
    durationSeconds: 60,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${id}`,
  };
}

const queue = () => useQueueStore.getState();
const queuedIds = () => queue().items.map((item) => item.id);

describe("queue store", () => {
  beforeEach(() => {
    queue().clear();
    savedFile.clear();
  });

  it("adds videos in order", () => {
    queue().add(video("a"));
    queue().add(video("b"));

    expect(queuedIds()).toEqual(["a", "b"]);
  });

  it("ignores a video that is already queued", () => {
    queue().add(video("a"));
    queue().add(video("a"));

    expect(queuedIds()).toEqual(["a"]);
  });

  it("adds several videos at once, skipping the ones already queued", () => {
    queue().add(video("b"));
    queue().addMany([video("a"), video("b"), video("c"), video("a")]);

    expect(queuedIds()).toEqual(["b", "a", "c"]);
  });

  it("keeps the same queue when every video is already queued", () => {
    queue().addMany([video("a"), video("b")]);
    const before = queue().items;
    queue().addMany([video("b"), video("a")]);

    expect(queue().items).toBe(before);
  });

  it("removes a single video", () => {
    ["a", "b", "c"].forEach((id) => {
      queue().add(video(id));
    });
    queue().remove("b");

    expect(queuedIds()).toEqual(["a", "c"]);
  });

  it("clears the whole queue", () => {
    queue().add(video("a"));
    queue().add(video("b"));
    queue().clear();

    expect(queue().items).toEqual([]);
  });

  it("handles a queue of more than 100 videos", () => {
    for (let index = 0; index < 150; index++) {
      queue().add(video(String(index)));
    }

    expect(queue().items).toHaveLength(150);
  });

  it("saves only the items to the queue file", async () => {
    queue().add(video("a"));

    await vi.waitFor(() => {
      expect(savedFile.get("queue")).toEqual({ state: { items: [video("a")] }, version: 1 });
    });
  });

  it("restores the saved queue on start-up", async () => {
    savedFile.set("queue", { state: { items: [video("a"), video("b")] }, version: 1 });

    await useQueueStore.persist.rehydrate();

    expect(queuedIds()).toEqual(["a", "b"]);
  });

  it("ignores a corrupted queue file instead of crashing", async () => {
    queue().add(video("a"));
    savedFile.set("queue", { state: { items: [{ id: 42 }] }, version: 1 });

    await useQueueStore.persist.rehydrate();

    expect(queuedIds()).toEqual(["a"]);
  });
});
