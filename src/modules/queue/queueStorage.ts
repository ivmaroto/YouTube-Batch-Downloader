import { load, type Store } from "@tauri-apps/plugin-store";
import type { PersistStorage, StorageValue } from "zustand/middleware";

/** Saved as `queue.json` in the app data directory (`%APPDATA%\<app identifier>` on Windows). */
const STORE_FILE = "queue.json";

let storePromise: Promise<Store> | null = null;

function getStore(): Promise<Store> {
  // Saving explicitly after every change keeps the file in sync even if the app is closed right away.
  storePromise ??= load(STORE_FILE, { autoSave: false });
  return storePromise;
}

/** Zustand `persist` storage backed by `tauri-plugin-store`, so the JSON file stays human-readable. */
export function createTauriStorage<S>(): PersistStorage<S> {
  return {
    getItem: async (name) => {
      const store = await getStore();
      return (await store.get<StorageValue<S>>(name)) ?? null;
    },
    setItem: async (name, value) => {
      try {
        const store = await getStore();
        await store.set(name, value);
        await store.save();
      } catch (error) {
        // A failed save must never break the UI: the in-memory queue keeps working.
        console.error("Could not save the download queue.", error);
      }
    },
    removeItem: async (name) => {
      const store = await getStore();
      await store.delete(name);
      await store.save();
    },
  };
}
