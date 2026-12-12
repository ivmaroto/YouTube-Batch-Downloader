import { beforeEach, describe, expect, it, vi } from "vitest";

import { useSettingsStore } from "./useSettingsStore";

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

const settings = () => useSettingsStore.getState();

async function restartWith(saved: unknown): Promise<void> {
  savedFile.set("settings", { state: saved, version: 1 });
  await useSettingsStore.persist.rehydrate();
}

describe("settings store", () => {
  beforeEach(() => {
    savedFile.clear();
    useSettingsStore.setState({ quality: "1080p", downloadFolder: null });
  });

  it("defaults to 1080p MP4 in the Downloads folder", () => {
    expect(settings().quality).toBe("1080p");
    expect(settings().downloadFolder).toBeNull();
  });

  it("saves the chosen quality and folder", async () => {
    settings().setQuality("720p");
    settings().setDownloadFolder("D:\\Videos");

    await vi.waitFor(() => {
      expect(savedFile.get("settings")).toEqual({
        state: { quality: "720p", downloadFolder: "D:\\Videos" },
        version: 1,
      });
    });
  });

  it("restores the saved settings", async () => {
    await restartWith({ quality: "best", downloadFolder: "D:\\Videos" });

    expect(settings().quality).toBe("best");
    expect(settings().downloadFolder).toBe("D:\\Videos");
  });

  it("falls back to the defaults for invalid values in the file", async () => {
    await restartWith({ quality: "8k", downloadFolder: 42 });

    expect(settings().quality).toBe("1080p");
    expect(settings().downloadFolder).toBeNull();
  });

  it("keeps the valid values of a partially invalid file", async () => {
    await restartWith({ quality: "480p", downloadFolder: "" });

    expect(settings().quality).toBe("480p");
    expect(settings().downloadFolder).toBeNull();
  });
});
