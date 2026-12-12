import { useDownloadStore } from "../useDownloadStore";

interface CancelDownloadButtonProps {
  videoId: string;
}

export function CancelDownloadButton({ videoId }: CancelDownloadButtonProps) {
  const cancel = useDownloadStore((store) => store.cancel);

  return (
    <button
      type="button"
      onClick={() => {
        cancel(videoId);
      }}
      className="shrink-0 text-xs text-zinc-400 transition-colors hover:text-red-400"
    >
      Cancel
    </button>
  );
}
