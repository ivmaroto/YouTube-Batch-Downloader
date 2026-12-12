import { useState, type ReactNode } from "react";

import { openFolder, revealFile } from "../explorer";

interface ShowInFolderButtonProps {
  path: string;
  /** A file is shown selected inside its folder; a folder is opened. */
  target: "file" | "folder";
  className: string;
  children: ReactNode;
}

/** Opens the file manager. If the path is gone, the button shows why instead. */
export function ShowInFolderButton({ path, target, className, children }: ShowInFolderButtonProps) {
  const [error, setError] = useState<string | null>(null);

  const show = async () => {
    try {
      await (target === "file" ? revealFile(path) : openFolder(path));
      setError(null);
    } catch (reason) {
      setError(String(reason));
    }
  };

  if (error) {
    return (
      <p role="alert" title={error} className="min-w-0 truncate text-xs text-red-400">
        {error}
      </p>
    );
  }

  return (
    <button
      type="button"
      title={path}
      onClick={() => {
        void show();
      }}
      className={className}
    >
      {children}
    </button>
  );
}
