import { useEffect, useState } from "react";

import { getDefaultDownloadFolder } from "./api";

/** Path of the user's Downloads folder, or `null` while it is being resolved. */
export function useDefaultDownloadFolder(): string | null {
  const [folder, setFolder] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    getDefaultDownloadFolder()
      .then((path) => {
        if (isMounted) {
          setFolder(path);
        }
      })
      .catch((error: unknown) => {
        console.error("Could not resolve the Downloads folder.", error);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  return folder;
}
