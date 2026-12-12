import { useMemo } from "react";

import { useQueueStore } from "@/modules/queue";
import { useSettingsStore } from "@/modules/settings";

import { selectVideosToDownload, useDownloadStore } from "../useDownloadStore";

export function ProcessQueueButton() {
  const queuedVideos = useQueueStore((state) => state.items);
  const states = useDownloadStore((state) => state.states);
  const isProcessing = useDownloadStore((state) => state.isProcessing);
  const startError = useDownloadStore((state) => state.startError);
  const start = useDownloadStore((state) => state.start);
  const quality = useSettingsStore((state) => state.quality);
  const destination = useSettingsStore((state) => state.downloadFolder);

  const videosToDownload = useMemo(
    () => selectVideosToDownload(queuedVideos, states),
    [queuedVideos, states],
  );

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => {
          void start(videosToDownload, { quality, destination });
        }}
        disabled={isProcessing || videosToDownload.length === 0}
        className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isProcessing ? "Processing queue…" : `Process queue (${String(videosToDownload.length)})`}
      </button>
      {startError && (
        <p role="alert" className="text-xs break-words text-red-400 select-text">
          {startError.message}
        </p>
      )}
    </div>
  );
}
