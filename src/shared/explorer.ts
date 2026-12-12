import { invoke } from "@tauri-apps/api/core";

/** Opens a folder in the system file manager. */
export async function openFolder(path: string): Promise<void> {
  await invoke("open_folder", { path });
}

/** Opens the folder that contains a file, with the file selected. */
export async function revealFile(path: string): Promise<void> {
  await invoke("reveal_file", { path });
}
