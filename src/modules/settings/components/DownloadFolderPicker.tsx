import { FolderIcon } from "@/shared/components/icons";
import { ShowInFolderButton } from "@/shared/components/ShowInFolderButton";

import { pickFolder } from "../api";
import { useDefaultDownloadFolder } from "../useDefaultDownloadFolder";

interface DownloadFolderPickerProps {
  /** `null` stands for the user's Downloads folder. */
  folder: string | null;
  isLocked: boolean;
  onChange: (folder: string) => void;
}

export function DownloadFolderPicker({ folder, isLocked, onChange }: DownloadFolderPickerProps) {
  const defaultFolder = useDefaultDownloadFolder();
  const folderPath = folder ?? defaultFolder;
  const shownFolder = folderPath ?? "Downloads";

  const chooseFolder = async () => {
    try {
      const chosen = await pickFolder(folderPath);
      if (chosen) {
        onChange(chosen);
      }
    } catch (error) {
      console.error("Could not open the folder picker.", error);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-zinc-400">Save to</span>
      <div className="flex items-center gap-2">
        {/* `rtl` cuts long paths at the start, so the folder name itself stays visible. */}
        <p
          title={shownFolder}
          dir="rtl"
          className="min-w-0 flex-1 truncate rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-left text-sm select-text"
        >
          <bdi>{shownFolder}</bdi>
        </p>
        {folderPath && (
          <ShowInFolderButton
            key={folderPath}
            path={folderPath}
            target="folder"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-700 text-zinc-300 transition-colors hover:border-zinc-500 hover:text-zinc-100"
          >
            <FolderIcon className="size-4" />
            <span className="sr-only">Open the folder</span>
          </ShowInFolderButton>
        )}
        <button
          type="button"
          disabled={isLocked}
          onClick={() => {
            void chooseFolder();
          }}
          className="rounded-lg border border-zinc-700 px-3 py-2 text-sm transition-colors hover:border-red-500 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-700 disabled:hover:text-inherit"
        >
          Change…
        </button>
      </div>
    </div>
  );
}
