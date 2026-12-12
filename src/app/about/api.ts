import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { resolveResource } from "@tauri-apps/api/path";

export interface AppVersions {
  app: string;
  /** `null` if yt-dlp could not be run. */
  ytDlp: string | null;
}

export async function getVersions(): Promise<AppVersions> {
  const [app, ytDlp] = await Promise.all([
    getVersion(),
    invoke<string>("yt_dlp_version").catch(() => null),
  ]);
  return { app, ytDlp };
}

/** Folder installed with the app that holds its license and the third-party notices. */
export function getLicensesFolder(): Promise<string> {
  return resolveResource("licenses");
}
