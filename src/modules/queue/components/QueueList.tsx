import type { QueuedVideo } from "../types";
import { QueueItem } from "./QueueItem";

interface QueueListProps {
  items: QueuedVideo[];
  onRemove: (videoId: string) => void;
}

export function QueueList({ items, onRemove }: QueueListProps) {
  return (
    <ol aria-label="Queued videos" className="flex flex-col gap-1">
      {items.map((video) => (
        <QueueItem key={video.id} video={video} onRemove={onRemove} />
      ))}
    </ol>
  );
}
