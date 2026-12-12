import { useEffect, useState } from "react";

import { getLicensesFolder, getVersions, type AppVersions } from "./api";

interface AboutInfo {
  versions: AppVersions | null;
  licensesFolder: string | null;
}

/** Loaded when the dialog opens, so the yt-dlp version reflects any update made since start. */
export function useAboutInfo(isOpen: boolean): AboutInfo {
  const [info, setInfo] = useState<AboutInfo>({ versions: null, licensesFolder: null });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let isCurrent = true;
    Promise.all([getVersions(), getLicensesFolder()])
      .then(([versions, licensesFolder]) => {
        if (isCurrent) {
          setInfo({ versions, licensesFolder });
        }
      })
      .catch((error: unknown) => {
        console.error("Could not load the app information.", error);
      });
    return () => {
      isCurrent = false;
    };
  }, [isOpen]);

  return info;
}
