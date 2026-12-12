import { formatVideoDetails } from "../formatVideoDetails";
import type { VideoSearchResult } from "../types";

interface SearchResultItemProps {
  video: VideoSearchResult;
  isQueued: boolean;
  onAdd?: (video: VideoSearchResult) => void;
}

export function SearchResultItem({ video, isQueued, onAdd }: SearchResultItemProps) {
  const details = formatVideoDetails(video);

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
        disabled={!onAdd || isQueued}
        aria-label={
          isQueued
            ? `"${video.title}" is already in the queue`
            : `Add "${video.title}" to the queue`
        }
        title={isQueued ? "Already in the queue" : "Add to queue"}
        className={
          isQueued
            ? "flex size-9 shrink-0 cursor-default items-center justify-center rounded-full border border-emerald-700 text-emerald-400"
            : "flex size-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 text-lg transition-colors hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-700 disabled:hover:text-inherit"
        }
      >
        {isQueued ? "✓" : "+"}
      </button>
    </li>
  );
}
