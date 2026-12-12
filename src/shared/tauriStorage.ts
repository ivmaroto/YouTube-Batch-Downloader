import { load, type Store } from "@tauri-apps/plugin-store";
import type { PersistStorage, StorageValue } from "zustand/middleware";

const stores = new Map<string, Promise<Store>>();

/** Files live in the app data directory (`%APPDATA%\<app identifier>` on Windows). */
function getStore(fileName: string): Promise<Store> {
  let store = stores.get(fileName);
  if (!store) {
    // Saving explicitly after every change keeps the file in sync even if the app is closed right away.
    store = load(fileName, { autoSave: false });
    stores.set(fileName, store);
  }
  return store;
}

/**
 * Zustand `persist` storage backed by `tauri-plugin-store`, so the JSON file stays human-readable.
 * Each store gets its own file, such as `queue.json` or `settings.json`.
 */
export function createTauriStorage<S>(fileName: string): PersistStorage<S> {
  return {
    getItem: async (name) => {
      const store = await getStore(fileName);
      return (await store.get<StorageValue<S>>(name)) ?? null;
    },
    setItem: async (name, value) => {
      try {
        const store = await getStore(fileName);
        await store.set(name, value);
        await store.save();
      } catch (error) {
        // A failed save must never break the UI: the in-memory state keeps working.
        console.error(`Could not save ${fileName}.`, error);
      }
    },
    removeItem: async (name) => {
      const store = await getStore(fileName);
      await store.delete(name);
      await store.save();
    },
  };
}
