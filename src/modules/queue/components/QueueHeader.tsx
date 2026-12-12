import { useState } from "react";

import { ClearQueueConfirmation } from "./ClearQueueConfirmation";

interface QueueHeaderProps {
  count: number;
  isLocked: boolean;
  onClear: () => void;
}

export function QueueHeader({ count, isLocked, onClear }: QueueHeaderProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const canClear = count > 0 && !isLocked;

  if (isConfirming && canClear) {
    return (
      <ClearQueueConfirmation
        count={count}
        onConfirm={() => {
          setIsConfirming(false);
          onClear();
        }}
        onCancel={() => {
          setIsConfirming(false);
        }}
      />
    );
  }

  return (
    <div className="flex h-10 items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">
        Download queue <span className="font-normal text-zinc-400">({count})</span>
      </h2>
      <button
        type="button"
        onClick={() => {
          setIsConfirming(true);
        }}
        disabled={!canClear}
        className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs transition-colors hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-700 disabled:hover:text-inherit"
      >
        Clear queue
      </button>
    </div>
  );
}
