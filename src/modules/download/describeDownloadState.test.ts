import { describe, expect, it } from "vitest";

import { describeDownloadState, formatTransferRate } from "./describeDownloadState";

describe("describeDownloadState", () => {
  it("describes the progress of a download", () => {
    const state = {
      status: "downloading",
      progress: { stream: "video", percent: 45.9, bytesPerSecond: 3_355_443, etaSeconds: 42 },
    } as const;

    expect(describeDownloadState(state)).toBe("Downloading video · 45% · 3.2 MB/s · 0:42 left");
  });

  it("leaves out what yt-dlp does not know yet", () => {
    const state = {
      status: "downloading",
      progress: { stream: "audio", percent: null, bytesPerSecond: null, etaSeconds: null },
    } as const;

    expect(describeDownloadState(state)).toBe("Downloading audio");
  });

  it("says a download is starting before the first progress report", () => {
    expect(describeDownloadState({ status: "downloading", progress: null })).toBe("Starting…");
  });

  it("includes the reason of a failure", () => {
    const state = {
      status: "failed",
      error: { kind: "diskFull", message: "There is not enough free space." },
    } as const;

    expect(describeDownloadState(state)).toBe("Failed · There is not enough free space.");
  });
});

describe("formatTransferRate", () => {
  it("picks a readable unit", () => {
    expect(formatTransferRate(512)).toBe("512 B/s");
    expect(formatTransferRate(1536)).toBe("1.5 KB/s");
    expect(formatTransferRate(150 * 1024 * 1024)).toBe("150 MB/s");
    expect(formatTransferRate(5 * 1024 ** 4)).toBe("5120 GB/s");
  });
});
