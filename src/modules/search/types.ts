/** Mirrors `VideoSearchResult` in `src-tauri/src/search/mod.rs`. */
export interface VideoSearchResult {
  id: string;
  title: string;
  channel: string | null;
  durationSeconds: number | null;
  thumbnailUrl: string;
  url: string;
}

/** Mirrors `SearchError::kind` in `src-tauri/src/search/error.rs`. */
export type SearchErrorKind = "invalidQuery" | "engineUnavailable" | "offline" | "failed";

export type SearchState =
  | { status: "idle" }
  | { status: "loading"; query: string }
  | { status: "success"; query: string; results: VideoSearchResult[] }
  | { status: "error"; query: string; error: SearchFailure };

export class SearchFailure extends Error {
  readonly kind: SearchErrorKind;

  constructor(kind: SearchErrorKind, message: string) {
    super(message);
    this.name = "SearchFailure";
    this.kind = kind;
  }
}
