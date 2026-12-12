interface ClearQueueConfirmationProps {
  count: number;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Replaces the queue header while the user confirms, since clearing cannot be undone. */
export function ClearQueueConfirmation({
  count,
  onConfirm,
  onCancel,
}: ClearQueueConfirmationProps) {
  return (
    <div
      role="group"
      aria-label="Confirm clearing the queue"
      className="flex h-10 items-center justify-between gap-2 rounded-lg bg-zinc-900 px-3"
    >
      <p className="text-sm">
        Remove all {count} {count === 1 ? "video" : "videos"}?
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="rounded-lg border border-zinc-700 px-3 py-1 text-xs transition-colors hover:border-zinc-500"
        >
          Keep
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium transition-colors hover:bg-red-500"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
