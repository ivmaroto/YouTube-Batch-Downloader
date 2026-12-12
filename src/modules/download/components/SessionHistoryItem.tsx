import { memo } from "react";

import { FolderIcon } from "@/shared/components/icons";
import { ShowInFolderButton } from "@/shared/components/ShowInFolderButton";

import type { SessionHistoryEntry } from "../types";

const OUTCOMES: Record<SessionHistoryEntry["status"], { icon: string; className: string }> = {
  completed: { icon: "✓", className: "text-emerald-400" },
  failed: { icon: "✕", className: "text-red-400" },
  cancelled: { icon: "–", className: "text-zinc-400" },
};

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

interface SessionHistoryItemProps {
  entry: SessionHistoryEntry;
}

export const SessionHistoryItem = memo(function SessionHistoryItem({
  entry,
}: SessionHistoryItemProps) {
  const outcome = OUTCOMES[entry.status];
  const detail =
    entry.status === "failed"
      ? entry.error.message
      : entry.status === "completed"
        ? (entry.filePath ?? undefined)
        : undefined;

  return (
    <li className="flex items-start gap-2 text-xs" title={detail}>
      <span aria-hidden className={`w-3 shrink-0 font-semibold ${outcome.className}`}>
        {outcome.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate">{entry.title}</p>
        {entry.status === "failed" && (
          <p className="truncate text-red-400">{entry.error.message}</p>
        )}
      </div>
      {entry.status === "completed" && entry.filePath && (
        <ShowInFolderButton
          path={entry.filePath}
          target="file"
          className="shrink-0 rounded p-0.5 text-zinc-500 transition-colors hover:text-zinc-100"
        >
          <FolderIcon className="size-4" />
          <span className="sr-only">Show "{entry.title}" in its folder</span>
        </ShowInFolderButton>
      )}
      <time
        dateTime={new Date(entry.finishedAt).toISOString()}
        className="shrink-0 text-zinc-500 tabular-nums"
      >
        {timeFormat.format(entry.finishedAt)}
      </time>
    </li>
  );
});
