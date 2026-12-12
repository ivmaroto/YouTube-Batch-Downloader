import { formatDuration } from "@/shared/formatDuration";

import type { VideoSearchResult } from "../types";

interface SearchResultItemProps {
  video: VideoSearchResult;
  onAdd?: (video: VideoSearchResult) => void;
}

export function SearchResultItem({ video, onAdd }: SearchResultItemProps) {
  const duration = video.durationSeconds === null ? null : formatDuration(video.durationSeconds);
  const details = [video.channel, duration].filter((detail) => detail !== null).join(" · ");

  return (
    <li className="flex items-center gap-4 rounded-lg p-2 hover:bg-zinc-900">
      <img
        src={video.thumbnailUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        className="aspect-video w-40 shrink-0 rounded-md bg-zinc-800 object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium" title={video.title}>
          {video.title}
        </p>
        {details && <p className="mt-1 truncate text-xs text-zinc-400">{details}</p>}
      </div>
      <button
        type="button"
        onClick={() => onAdd?.(video)}
        disabled={!onAdd}
        aria-label={`Add "${video.title}" to the queue`}
        title="Add to queue"
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-lg transition-colors hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-700 disabled:hover:text-inherit"
      >
        +
      </button>
    </li>
  );
}
