import type { VideoSearchResult } from "../types";
import { useVideoSearch } from "../useVideoSearch";
import { SearchBar } from "./SearchBar";
import { SearchFeedback } from "./SearchFeedback";
import { SearchResultList } from "./SearchResultList";

interface SearchPanelProps {
  /** Omit to render the add buttons disabled. */
  onAddToQueue?: (video: VideoSearchResult) => void;
}

export function SearchPanel({ onAddToQueue }: SearchPanelProps) {
  const { state, search } = useVideoSearch();
  const hasResults = state.status === "success" && state.results.length > 0;

  return (
    <section aria-label="Search" className="flex min-h-0 flex-1 flex-col gap-4">
      <SearchBar
        isSearching={state.status === "loading"}
        onSearch={(query) => {
          void search(query);
        }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        {hasResults ? (
          <SearchResultList results={state.results} onAdd={onAddToQueue} />
        ) : (
          <SearchFeedback state={state} />
        )}
      </div>
    </section>
  );
}
