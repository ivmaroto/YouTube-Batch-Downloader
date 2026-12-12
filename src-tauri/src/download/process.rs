//! Stops a running yt-dlp process together with the processes it started.

use tauri_plugin_shell::process::CommandChild;

/// On Windows yt-dlp.exe unpacks itself into a child process and starts ffmpeg to merge streams,
/// so killing only the process we spawned would leave them running and writing to disk.
#[cfg(windows)]
pub fn kill_tree(child: CommandChild) {
    use std::os::windows::process::CommandExt;

    /// Keeps a console window from flashing while `taskkill` runs.
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let pid = child.pid().to_string();
    let killed_tree = std::process::Command::new("taskkill")
        .args(["/PID", &pid, "/T", "/F"])
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .is_ok_and(|status| status.success());

    if !killed_tree {
        kill(child);
    }
}

#[cfg(not(windows))]
pub fn kill_tree(child: CommandChild) {
    kill(child);
}

fn kill(child: CommandChild) {
    let pid = child.pid();
    if let Err(error) = child.kill() {
        eprintln!("Could not stop yt-dlp (pid {pid}): {error}");
    }
}
