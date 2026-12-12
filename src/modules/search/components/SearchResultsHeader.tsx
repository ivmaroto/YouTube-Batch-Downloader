interface SearchResultsHeaderProps {
  query: string;
  resultCount: number;
  /** Results not queued yet. */
  addableCount: number;
  onAddAll?: () => void;
}

export function SearchResultsHeader({
  query,
  resultCount,
  addableCount,
  onAddAll,
}: SearchResultsHeaderProps) {
  return (
    <div className="flex h-8 items-center justify-between gap-2">
      <h2 className="min-w-0 truncate text-sm text-zinc-400">
        {resultCount} results for <span className="text-zinc-200">“{query}”</span>
      </h2>
      {onAddAll && (
        <button
          type="button"
          onClick={onAddAll}
          disabled={addableCount === 0}
          className="shrink-0 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs transition-colors hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-700 disabled:hover:text-inherit"
        >
          {addableCount === 0 ? "All in queue" : `Add all (${String(addableCount)})`}
        </button>
      )}
    </div>
  );
}
