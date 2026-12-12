import { useEffect } from "react";

import { listenToDownloadEvents, requestAttentionIfInBackground } from "./api";
import { useDownloadStore } from "./useDownloadStore";

/** Keeps the download store in sync with the backend. Mount it once, at the app root. */
export function useDownloadEvents(): void {
  useEffect(() => {
    const { applyStatus, finish } = useDownloadStore.getState();
    const subscription = listenToDownloadEvents({
      onStatus: applyStatus,
      onFinished: () => {
        finish();
        requestAttentionIfInBackground().catch((error: unknown) => {
          console.warn("Could not flash the taskbar button.", error);
        });
      },
    });

    return () => {
      void subscription.then((unlisten) => {
        unlisten();
      });
    };
  }, []);
}
