import { create } from "zustand";
import { persist } from "zustand/middleware";

import { createTauriStorage } from "@/shared/tauriStorage";

import { DEFAULT_QUALITY, isVideoQuality } from "./qualityOptions";
import type { DownloadSettings, VideoQuality } from "./types";

interface SettingsState extends DownloadSettings {
  setQuality: (quality: VideoQuality) => void;
  setDownloadFolder: (folder: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      quality: DEFAULT_QUALITY,
      downloadFolder: null,
      setQuality: (quality) => {
        set({ quality });
      },
      setDownloadFolder: (downloadFolder) => {
        set({ downloadFolder });
      },
    }),
    {
      name: "settings",
      version: 1,
      storage: createTauriStorage<DownloadSettings>("settings.json"),
      partialize: ({ quality, downloadFolder }) => ({ quality, downloadFolder }),
      // The file can be edited by hand: keep each valid value and fall back to the default for the rest.
      merge: (persisted, current) => ({ ...current, ...validSettings(persisted) }),
    },
  ),
);

function validSettings(value: unknown): Partial<DownloadSettings> {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const settings: Partial<DownloadSettings> = {};
  if ("quality" in value && isVideoQuality(value.quality)) {
    settings.quality = value.quality;
  }
  if ("downloadFolder" in value && isFolder(value.downloadFolder)) {
    settings.downloadFolder = value.downloadFolder;
  }
  return settings;
}

function isFolder(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.trim().length > 0);
}
