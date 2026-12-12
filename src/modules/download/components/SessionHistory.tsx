import { useDownloadStore } from "../useDownloadStore";
import { SessionHistoryItem } from "./SessionHistoryItem";

/** Videos completed, failed or cancelled since the app was opened. Hidden until there is one. */
export function SessionHistory() {
  const history = useDownloadStore((store) => store.history);

  if (history.length === 0) {
    return null;
  }

  const completed = history.filter((entry) => entry.status === "completed").length;

  return (
    <section aria-label="Session history" className="flex max-h-48 flex-col gap-2">
      <h2 className="text-sm font-semibold">
        This session{" "}
        <span className="font-normal text-zinc-400">
          ({completed} of {history.length} downloaded)
        </span>
      </h2>
      <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
        {history.map((entry) => (
          <SessionHistoryItem key={`${entry.videoId}-${String(entry.finishedAt)}`} entry={entry} />
        ))}
      </ol>
    </section>
  );
}
