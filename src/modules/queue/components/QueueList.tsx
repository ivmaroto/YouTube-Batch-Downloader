import type { ComponentType } from "react";

import type { QueuedVideo, QueueItemStatusProps } from "../types";
import { QueueItem } from "./QueueItem";

interface QueueListProps {
  items: QueuedVideo[];
  ItemStatus?: ComponentType<QueueItemStatusProps>;
  isLocked: boolean;
  onRemove: (videoId: string) => void;
}

export function QueueList({ items, ItemStatus, isLocked, onRemove }: QueueListProps) {
  return (
    <ol aria-label="Queued videos" className="flex flex-col gap-1">
      {items.map((video) => (
        <QueueItem
          key={video.id}
          video={video}
          ItemStatus={ItemStatus}
          isLocked={isLocked}
          onRemove={onRemove}
        />
      ))}
    </ol>
  );
}
