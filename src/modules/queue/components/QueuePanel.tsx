import type { ComponentType } from "react";

import { EmptyState } from "@/shared/components/EmptyState";
import { QueueIcon } from "@/shared/components/icons";

import type { QueueItemStatusProps } from "../types";
import { useQueueStore } from "../useQueueStore";
import { QueueHeader } from "./QueueHeader";
import { QueueList } from "./QueueList";

interface QueuePanelProps {
  /** Rendered under each video, so other modules can show their own per-video state. */
  ItemStatus?: ComponentType<QueueItemStatusProps>;
  /** Prevents removing videos, for example while the queue is being downloaded. */
  isLocked?: boolean;
}

export function QueuePanel({ ItemStatus, isLocked = false }: QueuePanelProps) {
  const items = useQueueStore((state) => state.items);
  const remove = useQueueStore((state) => state.remove);
  const clear = useQueueStore((state) => state.clear);

  return (
    <section aria-label="Download queue" className="flex min-h-0 flex-1 flex-col gap-4">
      <QueueHeader count={items.length} isLocked={isLocked} onClear={clear} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length > 0 ? (
          <QueueList items={items} ItemStatus={ItemStatus} isLocked={isLocked} onRemove={remove} />
        ) : (
          <EmptyState Icon={QueueIcon} title="Your queue is empty">
            Add videos from the search results with + and download them all at once.
          </EmptyState>
        )}
      </div>
    </section>
  );
}
