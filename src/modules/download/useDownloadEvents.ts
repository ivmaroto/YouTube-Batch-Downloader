import { useEffect } from "react";

import { listenToDownloadEvents } from "./api";
import { useDownloadStore } from "./useDownloadStore";

/** Keeps the download store in sync with the backend. Mount it once, at the app root. */
export function useDownloadEvents(): void {
  useEffect(() => {
    const { applyStatus, finish } = useDownloadStore.getState();
    const subscription = listenToDownloadEvents({ onStatus: applyStatus, onFinished: finish });

    return () => {
      void subscription.then((unlisten) => {
        unlisten();
      });
    };
  }, []);
}
