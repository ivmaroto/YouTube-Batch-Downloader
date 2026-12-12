import { ShowInFolderButton } from "@/shared/components/ShowInFolderButton";

import { describeDownloadState } from "../describeDownloadState";
import type { DownloadState } from "../types";
import { isFinished, useDownloadStore } from "../useDownloadStore";
import { CancelDownloadButton } from "./CancelDownloadButton";
import { DownloadProgressBar } from "./DownloadProgressBar";

const STATUS_COLORS: Record<DownloadState["status"], string> = {
  pending: "text-zinc-400",
  downloading: "text-sky-400",
  processing: "animate-pulse text-sky-400",
  completed: "text-emerald-400",
  failed: "text-red-400",
  cancelled: "text-zinc-400",
};

interface DownloadStatusBadgeProps {
  videoId: string;
}

/** Subscribes to a single video so a progress update only re-renders its own badge. */
export function DownloadStatusBadge({ videoId }: DownloadStatusBadgeProps) {
  const state = useDownloadStore((store) => store.states[videoId]);
  if (!state) {
    return null;
  }

  const description = describeDownloadState(state);
  const tooltip = state.status === "completed" ? (state.filePath ?? undefined) : description;

  return (
    <div className="mt-1 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <p
          role="status"
          title={tooltip}
          className={`truncate text-xs font-medium ${STATUS_COLORS[state.status]}`}
        >
          {description}
        </p>
        {!isFinished(state) && <CancelDownloadButton videoId={videoId} />}
        {state.status === "completed" && state.filePath && (
          <ShowInFolderButton
            path={state.filePath}
            target="file"
            className="shrink-0 text-xs text-zinc-400 transition-colors hover:text-zinc-100"
          >
            Show in folder
          </ShowInFolderButton>
        )}
      </div>
      {state.status === "downloading" && (
        <DownloadProgressBar percent={state.progress === null ? 0 : state.progress.percent} />
      )}
      {state.status === "processing" && <DownloadProgressBar percent={null} />}
    </div>
  );
}
