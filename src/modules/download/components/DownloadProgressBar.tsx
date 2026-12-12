interface DownloadProgressBarProps {
  /** `null` shows an indeterminate bar, for when the size is unknown. */
  percent: number | null;
}

export function DownloadProgressBar({ percent }: DownloadProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent ?? undefined}
      className="h-1 overflow-hidden rounded-full bg-zinc-800"
    >
      <div
        className={`h-full rounded-full bg-sky-500 transition-[width] duration-500 ${percent === null ? "w-full animate-pulse" : ""}`}
        style={percent === null ? undefined : { width: `${String(percent)}%` }}
      />
    </div>
  );
}
