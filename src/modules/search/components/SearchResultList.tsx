import type { VideoSearchResult } from "../types";
import { SearchResultItem } from "./SearchResultItem";

interface SearchResultListProps {
  results: VideoSearchResult[];
  onAdd?: (video: VideoSearchResult) => void;
}

export function SearchResultList({ results, onAdd }: SearchResultListProps) {
  return (
    <ul aria-label="Search results" className="flex flex-col gap-1">
      {results.map((video) => (
        <SearchResultItem key={video.id} video={video} onAdd={onAdd} />
      ))}
    </ul>
  );
}
