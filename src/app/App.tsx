import {
  CancelQueueButton,
  DownloadStatusBadge,
  ProcessQueueButton,
  SessionHistory,
  useDownloadEvents,
  useDownloadStore,
} from "@/modules/download";
import { QueuePanel, useQueuedIds, useQueueStore } from "@/modules/queue";
import { SearchPanel } from "@/modules/search";
import { DownloadSettingsPanel } from "@/modules/settings";
import { AppLogo } from "@/shared/components/icons";

export function App() {
  const addToQueue = useQueueStore((state) => state.add);
  const addAllToQueue = useQueueStore((state) => state.addMany);
  const queuedIds = useQueuedIds();
  const isDownloading = useDownloadStore((state) => state.isProcessing);
  useDownloadEvents();

  return (
    <main className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-zinc-800 px-6 py-4">
        <AppLogo className="size-7" />
        <h1 className="text-lg font-semibold tracking-tight">YouTube Batch Downloader</h1>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col p-6">
          <SearchPanel
            onAddToQueue={addToQueue}
            onAddAllToQueue={addAllToQueue}
            queuedIds={queuedIds}
          />
        </div>
        <aside className="flex w-80 shrink-0 flex-col gap-4 border-l border-zinc-800 p-6 lg:w-96">
          <QueuePanel ItemStatus={DownloadStatusBadge} isLocked={isDownloading} />
          <DownloadSettingsPanel isLocked={isDownloading} />
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <ProcessQueueButton />
            </div>
            <CancelQueueButton />
          </div>
          <SessionHistory />
        </aside>
      </div>
    </main>
  );
}
