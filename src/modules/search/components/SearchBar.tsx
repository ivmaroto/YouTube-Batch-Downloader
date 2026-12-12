import { useState, type SubmitEvent } from "react";

import { MAX_QUERY_LENGTH } from "../api";

interface SearchBarProps {
  isSearching: boolean;
  onSearch: (query: string) => void;
}

export function SearchBar({ isSearching, onSearch }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const canSearch = query.trim().length > 0 && !isSearching;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canSearch) {
      onSearch(query);
    }
  };

  return (
    <form role="search" onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        maxLength={MAX_QUERY_LENGTH}
        placeholder="Search YouTube videos"
        aria-label="Search YouTube videos"
        autoFocus
        className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm placeholder:text-zinc-500 focus:border-red-500 focus:outline-none"
      />
      <button
        type="submit"
        disabled={!canSearch}
        className="rounded-lg bg-red-600 px-5 py-2 text-sm font-medium transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSearching ? "Searching…" : "Search"}
      </button>
    </form>
  );
}
