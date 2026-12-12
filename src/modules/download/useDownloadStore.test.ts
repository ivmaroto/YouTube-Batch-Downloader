import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DownloadOptions } from "./types";
import { selectVideosToDownload, useDownloadStore } from "./useDownloadStore";

const invoke = vi.hoisted(() => vi.fn<(command: string, args: unknown) => Promise<unknown>>());

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

const downloads = () => useDownloadStore.getState();

const video = (id: string) => ({ id, title: `Video ${id}` });

const options: DownloadOptions = { quality: "720p", destination: "D:\\Videos" };

describe("download store", () => {
  beforeEach(() => {
    invoke.mockReset().mockResolvedValue(undefined);
    useDownloadStore.setState({
      states: {},
      history: [],
      titles: {},
      isProcessing: false,
      startError: null,
    });
  });

  it("marks every video as pending and asks the backend to process them in order", async () => {
    await downloads().start([video("a"), video("b")], options);

    expect(invoke).toHaveBeenCalledWith("process_queue", {
      videoIds: ["a", "b"],
      quality: "720p",
      destination: "D:\\Videos",
    });
    expect(downloads().isProcessing).toBe(true);
    expect(downloads().states).toEqual({ a: { status: "pending" }, b: { status: "pending" } });
  });

  it("does nothing when there is nothing to download", async () => {
    await downloads().start([], options);

    expect(invoke).not.toHaveBeenCalled();
    expect(downloads().isProcessing).toBe(false);
  });

  it("ignores a second start while the queue is being processed", async () => {
    await downloads().start([video("a")], options);
    await downloads().start([video("b")], options);

    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("applies status events from the backend", async () => {
    await downloads().start([video("a"), video("b")], options);
    downloads().applyStatus({ videoId: "a", status: "completed", filePath: "C:\\a.mp4" });
    downloads().applyStatus({
      videoId: "b",
      status: "failed",
      error: { kind: "offline", message: "No connection" },
    });

    expect(downloads().states).toEqual({
      a: { status: "completed", filePath: "C:\\a.mp4" },
      b: { status: "failed", error: { kind: "offline", message: "No connection" } },
    });
  });

  it("stops processing when the backend reports the queue is finished", async () => {
    await downloads().start([video("a")], options);
    downloads().finish();

    expect(downloads().isProcessing).toBe(false);
  });

  it("records finished videos in the session history, newest first", async () => {
    await downloads().start([video("a"), video("b")], options);
    downloads().applyStatus({ videoId: "a", status: "downloading", progress: null });
    downloads().applyStatus({ videoId: "a", status: "completed", filePath: null });
    downloads().applyStatus({ videoId: "b", status: "cancelled" });

    expect(downloads().history).toEqual([
      {
        videoId: "b",
        title: "Video b",
        finishedAt: expect.any(Number) as number,
        status: "cancelled",
      },
      {
        videoId: "a",
        title: "Video a",
        finishedAt: expect.any(Number) as number,
        status: "completed",
        filePath: null,
      },
    ]);
  });

  it("asks the backend to cancel one video or the whole queue", async () => {
    await downloads().start([video("a"), video("b")], options);
    downloads().cancel("a");
    downloads().cancelAll();

    expect(invoke).toHaveBeenCalledWith("cancel_download", { videoId: "a" });
    expect(invoke).toHaveBeenCalledWith("cancel_queue");
  });

  it("restores the previous state and keeps the error when the backend refuses to start", async () => {
    invoke.mockRejectedValue({ kind: "alreadyRunning", message: "Already running." });

    await downloads().start([video("a")], options);

    expect(downloads().isProcessing).toBe(false);
    expect(downloads().states).toEqual({});
    expect(downloads().startError).toMatchObject({
      kind: "alreadyRunning",
      message: "Already running.",
    });
  });
});

describe("selectVideosToDownload", () => {
  it("skips videos that were already downloaded and retries failed or cancelled ones", () => {
    const states = {
      a: { status: "completed", filePath: null },
      b: { status: "failed", error: { kind: "failed", message: "Boom" } },
      c: { status: "cancelled" },
    } as const;

    const videos = ["a", "b", "c", "d"].map(video);
    expect(selectVideosToDownload(videos, states).map(({ id }) => id)).toEqual(["b", "c", "d"]);
  });
});
