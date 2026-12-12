import { useEffect, useRef } from "react";

import { AppLogo, FolderIcon } from "@/shared/components/icons";
import { ShowInFolderButton } from "@/shared/components/ShowInFolderButton";

import { useAboutInfo } from "./useAboutInfo";

interface AboutDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AboutDialog({ isOpen, onClose }: AboutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { versions, licensesFolder } = useAboutInfo(isOpen);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && !dialog?.open) {
      dialog?.showModal();
    } else if (!isOpen && dialog?.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="about-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="m-auto w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-950 p-0 text-zinc-100 backdrop:bg-black/60"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-center gap-3">
          <AppLogo className="size-10" />
          <div>
            <h2 id="about-title" className="font-semibold">
              YouTube Batch Downloader
            </h2>
            <p className="text-sm text-zinc-400">Version {versions?.app ?? "…"}</p>
          </div>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-zinc-400">Download engine</dt>
          <dd className="select-text">
            yt-dlp {versions ? (versions.ytDlp ?? "not available") : "…"}
          </dd>
        </dl>
        <p className="-mt-3 text-xs text-zinc-500">
          yt-dlp checks for updates every time the app starts, so it keeps working when YouTube
          changes.
        </p>

        <div className="flex flex-col gap-2 text-xs text-zinc-400">
          <p>
            Free software under the MIT license. Includes yt-dlp (Unlicense) and FFmpeg, licensed
            under the GNU GPL v3. Their license texts and where to get the FFmpeg source code are in
            the licenses folder.
          </p>
          <p>Not affiliated with, sponsored or endorsed by YouTube or Google.</p>
        </div>

        <div className="flex justify-end gap-2">
          {licensesFolder && (
            <ShowInFolderButton
              path={licensesFolder}
              target="folder"
              className="flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2 text-sm transition-colors hover:border-zinc-500"
            >
              <FolderIcon className="size-4" />
              Licenses
            </ShowInFolderButton>
          )}
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium transition-colors hover:bg-red-500"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
