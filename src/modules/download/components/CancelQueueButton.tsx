import { useDownloadStore } from "../useDownloadStore";

/** Shown only while the queue is being processed. */
export function CancelQueueButton() {
  const isProcessing = useDownloadStore((store) => store.isProcessing);
  const cancelAll = useDownloadStore((store) => store.cancelAll);

  if (!isProcessing) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={cancelAll}
      className="rounded-lg border border-zinc-700 px-4 py-2.5 text-sm transition-colors hover:border-red-500 hover:text-red-400"
    >
      Cancel all
    </button>
  );
}
