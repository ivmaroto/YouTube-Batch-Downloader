import { memo, type ComponentType } from "react";

import { formatVideoDetails } from "@/modules/search";

import type { QueuedVideo, QueueItemStatusProps } from "../types";

interface QueueItemProps {
  video: QueuedVideo;
  ItemStatus?: ComponentType<QueueItemStatusProps>;
  isLocked: boolean;
  onRemove: (videoId: string) => void;
}

// Memoized so adding or removing one video does not re-render the rest of a long queue.
export const QueueItem = memo(function QueueItem({
  video,
  ItemStatus,
  isLocked,
  onRemove,
}: QueueItemProps) {
  const details = formatVideoDetails(video);

  return (
    <li className="flex items-center gap-3 rounded-lg p-2 hover:bg-zinc-900">
      <img
        src={video.thumbnailUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="aspect-video w-20 shrink-0 rounded bg-zinc-800 object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm" title={video.title}>
          {video.title}
        </p>
        {details && <p className="truncate text-xs text-zinc-400">{details}</p>}
        {ItemStatus && <ItemStatus videoId={video.id} />}
      </div>
      <button
        type="button"
        onClick={() => {
          onRemove(video.id);
        }}
        disabled={isLocked}
        aria-label={`Remove "${video.title}" from the queue`}
        title="Remove from queue"
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-red-400 disabled:invisible"
      >
        ✕
      </button>
    </li>
  );
});
