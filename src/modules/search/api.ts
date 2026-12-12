import { invoke } from "@tauri-apps/api/core";

import { SearchFailure, type SearchErrorKind, type VideoSearchResult } from "./types";

export const MAX_QUERY_LENGTH = 200;

interface SearchErrorPayload {
  kind: SearchErrorKind;
  message: string;
}

export async function searchVideos(query: string): Promise<VideoSearchResult[]> {
  try {
    return await invoke<VideoSearchResult[]>("search_videos", { query });
  } catch (error) {
    throw toSearchFailure(error);
  }
}

export function toSearchFailure(error: unknown): SearchFailure {
  if (error instanceof SearchFailure) {
    return error;
  }
  if (isSearchErrorPayload(error)) {
    return new SearchFailure(error.kind, error.message);
  }
  return new SearchFailure("failed", error instanceof Error ? error.message : String(error));
}

function isSearchErrorPayload(value: unknown): value is SearchErrorPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    "message" in value &&
    typeof value.kind === "string" &&
    typeof value.message === "string"
  );
}
