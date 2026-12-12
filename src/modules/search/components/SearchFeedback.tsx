import type { ReactNode } from "react";

import type { SearchErrorKind, SearchFailure, SearchState } from "../types";

const ERROR_MESSAGES: Record<SearchErrorKind, string | null> = {
  // Validation messages come from the backend and are already user-facing.
  invalidQuery: null,
  engineUnavailable: "The search engine could not be started. Reinstalling the app should fix it.",
  offline: "Could not connect to YouTube. Check your internet connection and try again.",
  failed: "The search failed. Please try again in a moment.",
};

interface SearchFeedbackProps {
  /** A successful state is only rendered here when it has no results. */
  state: SearchState;
}

export function SearchFeedback({ state }: SearchFeedbackProps) {
  switch (state.status) {
    case "idle":
      return <Message>Search for videos to add them to your download queue.</Message>;
    case "loading":
      return <Message>Searching for “{state.query}”…</Message>;
    case "success":
      return <Message>No videos found for “{state.query}”.</Message>;
    case "error":
      return <ErrorMessage error={state.error} />;
  }
}

function Message({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="py-12 text-center text-sm text-zinc-400">
      {children}
    </p>
  );
}

function ErrorMessage({ error }: { error: SearchFailure }) {
  const friendlyMessage = ERROR_MESSAGES[error.kind];

  return (
    <div role="alert" className="py-12 text-center text-sm">
      <p className="text-red-400">{friendlyMessage ?? error.message}</p>
      {friendlyMessage && error.kind !== "offline" && (
        <p className="mt-2 text-xs break-words text-zinc-500 select-text">{error.message}</p>
      )}
    </div>
  );
}
