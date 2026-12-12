import { downloadDir } from "@tauri-apps/api/path";
import { open } from "@tauri-apps/plugin-dialog";

/** Opens the system folder picker. Resolves to `null` if the user closes it without choosing. */
export function pickFolder(startFolder: string | null): Promise<string | null> {
  return open({
    title: "Choose where to save your videos",
    directory: true,
    multiple: false,
    defaultPath: startFolder ?? undefined,
  });
}

/** The user's Downloads folder, used when they have not chosen another one. */
export function getDefaultDownloadFolder(): Promise<string> {
  return downloadDir();
}
