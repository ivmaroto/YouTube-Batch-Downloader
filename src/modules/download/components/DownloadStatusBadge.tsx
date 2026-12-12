import type { DownloadState } from "../types";
import { useDownloadStore } from "../useDownloadStore";

const BADGES: Record<DownloadState["status"], { label: string; className: string }> = {
  pending: { label: "Pending", className: "text-zinc-400" },
  downloading: { label: "Downloading…", className: "animate-pulse text-sky-400" },
  completed: { label: "Done", className: "text-emerald-400" },
  failed: { label: "Failed", className: "text-red-400" },
};

interface DownloadStatusBadgeProps {
  videoId: string;
}

/** Subscribes to a single video so a status change only re-renders its own badge. */
export function DownloadStatusBadge({ videoId }: DownloadStatusBadgeProps) {
  const state = useDownloadStore((store) => store.states[videoId]);
  if (!state) {
    return null;
  }

  const badge = BADGES[state.status];
  const detail =
    state.status === "failed"
      ? state.error.message
      : state.status === "completed"
        ? (state.filePath ?? undefined)
        : undefined;

  return (
    <p role="status" title={detail} className={`truncate text-xs font-medium ${badge.className}`}>
      {badge.label}
      {state.status === "failed" && <span className="font-normal"> · {state.error.message}</span>}
    </p>
  );
}
