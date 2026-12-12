import type { VideoSearchResult } from "../types";
import { useVideoSearch } from "../useVideoSearch";
import { SearchBar } from "./SearchBar";
import { SearchFeedback } from "./SearchFeedback";
import { SearchResultList } from "./SearchResultList";
import { SearchResultsHeader } from "./SearchResultsHeader";

const NO_QUEUED_IDS: ReadonlySet<string> = new Set();

interface SearchPanelProps {
  /** Omit to render the add buttons disabled. */
  onAddToQueue?: (video: VideoSearchResult) => void;
  /** Omit to hide the "Add all" button. */
  onAddAllToQueue?: (videos: VideoSearchResult[]) => void;
  /** Ids of the videos already queued, rendered as added. */
  queuedIds?: ReadonlySet<string>;
}

export function SearchPanel({
  onAddToQueue,
  onAddAllToQueue,
  queuedIds = NO_QUEUED_IDS,
}: SearchPanelProps) {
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
      {hasResults && (
        <SearchResultsHeader
          query={state.query}
          resultCount={state.results.length}
          addableCount={state.results.filter(({ id }) => !queuedIds.has(id)).length}
          onAddAll={
            onAddAllToQueue &&
            (() => {
              onAddAllToQueue(state.results);
            })
          }
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {hasResults ? (
          <SearchResultList results={state.results} queuedIds={queuedIds} onAdd={onAddToQueue} />
        ) : (
          <SearchFeedback state={state} />
        )}
      </div>
    </section>
  );
}
