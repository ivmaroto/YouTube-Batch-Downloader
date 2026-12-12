import { beforeEach, describe, expect, it, vi } from "vitest";

import { selectVideosToDownload, useDownloadStore } from "./useDownloadStore";

const invoke = vi.hoisted(() => vi.fn<(command: string, args: unknown) => Promise<unknown>>());

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

const downloads = () => useDownloadStore.getState();

describe("download store", () => {
  beforeEach(() => {
    invoke.mockReset().mockResolvedValue(undefined);
    useDownloadStore.setState({ states: {}, isProcessing: false, startError: null });
  });

  it("marks every video as pending and asks the backend to process them in order", async () => {
    await downloads().start(["a", "b"]);

    expect(invoke).toHaveBeenCalledWith("process_queue", { videoIds: ["a", "b"] });
    expect(downloads().isProcessing).toBe(true);
    expect(downloads().states).toEqual({ a: { status: "pending" }, b: { status: "pending" } });
  });

  it("does nothing when there is nothing to download", async () => {
    await downloads().start([]);

    expect(invoke).not.toHaveBeenCalled();
    expect(downloads().isProcessing).toBe(false);
  });

  it("ignores a second start while the queue is being processed", async () => {
    await downloads().start(["a"]);
    await downloads().start(["b"]);

    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("applies status events from the backend", async () => {
    await downloads().start(["a", "b"]);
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
    await downloads().start(["a"]);
    downloads().finish();

    expect(downloads().isProcessing).toBe(false);
  });

  it("restores the previous state and keeps the error when the backend refuses to start", async () => {
    invoke.mockRejectedValue({ kind: "alreadyRunning", message: "Already running." });

    await downloads().start(["a"]);

    expect(downloads().isProcessing).toBe(false);
    expect(downloads().states).toEqual({});
    expect(downloads().startError).toMatchObject({
      kind: "alreadyRunning",
      message: "Already running.",
    });
  });
});

describe("selectVideosToDownload", () => {
  it("skips videos that were already downloaded and retries failed ones", () => {
    const states = {
      a: { status: "completed", filePath: null },
      b: { status: "failed", error: { kind: "failed", message: "Boom" } },
    } as const;

    expect(selectVideosToDownload(["a", "b", "c"], states)).toEqual(["b", "c"]);
  });
});
