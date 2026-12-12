import type { VideoSearchResult } from "../types";
import { SearchResultItem } from "./SearchResultItem";

interface SearchResultListProps {
  results: VideoSearchResult[];
  queuedIds: ReadonlySet<string>;
  onAdd?: (video: VideoSearchResult) => void;
}

export function SearchResultList({ results, queuedIds, onAdd }: SearchResultListProps) {
  return (
    <ul aria-label="Search results" className="flex flex-col gap-1">
      {results.map((video) => (
        <SearchResultItem
          key={video.id}
          video={video}
          isQueued={queuedIds.has(video.id)}
          onAdd={onAdd}
        />
      ))}
    </ul>
  );
}
