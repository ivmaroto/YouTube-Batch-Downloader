import { useCallback, useRef, useState } from "react";

import { searchVideos, toSearchFailure } from "./api";
import type { SearchState } from "./types";

export function useVideoSearch() {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  // Only the latest search may update the state, so a slow earlier one never overwrites it.
  const latestRequestId = useRef(0);

  const search = useCallback(async (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) {
      return;
    }

    const requestId = ++latestRequestId.current;
    const isLatest = () => requestId === latestRequestId.current;
    setState({ status: "loading", query });

    try {
      const results = await searchVideos(query);
      if (isLatest()) {
        setState({ status: "success", query, results });
      }
    } catch (error) {
      if (isLatest()) {
        setState({ status: "error", query, error: toSearchFailure(error) });
      }
    }
  }, []);

  return { state, search };
}
