//! Runs the yt-dlp sidecar bundled with the app and classifies its failures.

use tauri::AppHandle;
use tauri_plugin_shell::{ShellExt, process::Command};

const SIDECAR_NAME: &str = "yt-dlp";

/// Arguments applied to every invocation so results do not depend on the user's machine.
const BASE_ARGS: [&str; 6] = [
    "--ignore-config",
    "--no-warnings",
    "--encoding",
    "utf-8",
    "--socket-timeout",
    "15",
];

/// Fragments of yt-dlp error output that mean the disk ran out of space (Linux and Windows).
const DISK_FULL_MARKERS: [&str; 4] = [
    "no space left on device",
    "[errno 28]",
    "not enough space on the disk",
    "[winerror 112]",
];

/// Fragments of yt-dlp error output that mean the video itself cannot be downloaded.
const VIDEO_UNAVAILABLE_MARKERS: [&str; 8] = [
    "video unavailable",
    "private video",
    "this video has been removed",
    "this video is not available",
    "is not a valid url",
    "incomplete youtube id",
    "unsupported url",
    "http error 404",
];

/// Fragments of yt-dlp error output that mean YouTube could not be reached.
const NETWORK_ERROR_MARKERS: [&str; 11] = [
    "unable to download",
    "failed to resolve",
    "getaddrinfo",
    "name or service not known",
    "temporary failure in name resolution",
    "no address associated with hostname",
    "timed out",
    "connection refused",
    "connection reset",
    "network is unreachable",
    "[errno 11001]",
];

#[derive(Debug, Clone, thiserror::Error)]
pub enum YtDlpError {
    #[error("yt-dlp could not be started: {0}")]
    Unavailable(String),
    #[error("Could not connect to YouTube. Check your internet connection.")]
    Unreachable,
    #[error("There is not enough free space in the destination folder.")]
    DiskFull,
    #[error("This video is not available: {0}")]
    VideoUnavailable(String),
    #[error("{0}")]
    Failed(String),
}

/// Builds a yt-dlp sidecar command with the base arguments already applied.
pub fn command(app: &AppHandle) -> Result<Command, YtDlpError> {
    app.shell()
        .sidecar(SIDECAR_NAME)
        .map(|command| command.args(BASE_ARGS))
        .map_err(|error| YtDlpError::Unavailable(error.to_string()))
}

/// Runs yt-dlp to completion and returns its standard output.
pub async fn run(app: &AppHandle, args: &[&str]) -> Result<String, YtDlpError> {
    let output = command(app)?
        .args(args)
        .output()
        .await
        .map_err(|error| YtDlpError::Unavailable(error.to_string()))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).into_owned())
    } else {
        Err(classify_failure(&String::from_utf8_lossy(&output.stderr)))
    }
}

/// Maps yt-dlp error output to an error the user can act on.
pub fn classify_failure(stderr: &str) -> YtDlpError {
    let normalized = stderr.to_lowercase();
    let mentions = |markers: &[&str]| markers.iter().any(|marker| normalized.contains(marker));

    // Checked from the most to the least specific: a 404 also says "unable to download".
    if mentions(&DISK_FULL_MARKERS) {
        YtDlpError::DiskFull
    } else if mentions(&VIDEO_UNAVAILABLE_MARKERS) {
        YtDlpError::VideoUnavailable(last_error_line(stderr))
    } else if mentions(&NETWORK_ERROR_MARKERS) {
        YtDlpError::Unreachable
    } else {
        YtDlpError::Failed(last_error_line(stderr))
    }
}

/// yt-dlp prints its fatal error last, as `ERROR: [extractor] video id: message`.
fn last_error_line(stderr: &str) -> String {
    stderr
        .lines()
        .rev()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map(|line| without_extractor_prefix(line.trim_start_matches("ERROR:").trim()).to_owned())
        .unwrap_or_else(|| "yt-dlp exited without an error message.".to_owned())
}

/// Drops the `[youtube] dQw4w9WgXcQ: ` prefix, which means nothing to the user.
fn without_extractor_prefix(message: &str) -> &str {
    message
        .strip_prefix('[')
        .and_then(|rest| rest.split_once("] "))
        .and_then(|(_, rest)| rest.split_once(": "))
        .map_or(message, |(_, text)| text.trim())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dns_failure_is_reported_as_unreachable() {
        let stderr = "ERROR: [youtube:search] Unable to download API page: <urlopen error \
                      [Errno 11001] getaddrinfo failed> (caused by TransportError)";
        assert!(matches!(classify_failure(stderr), YtDlpError::Unreachable));
    }

    #[test]
    fn timeout_is_reported_as_unreachable() {
        let stderr = "ERROR: Read timed out. (read timeout=15.0)";
        assert!(matches!(classify_failure(stderr), YtDlpError::Unreachable));
    }

    #[test]
    fn other_failures_keep_the_last_error_line() {
        let stderr = "[youtube] Extracting\nERROR: Sign in to confirm your age\n";
        match classify_failure(stderr) {
            YtDlpError::Failed(message) => assert_eq!(message, "Sign in to confirm your age"),
            other => panic!("unexpected error: {other:?}"),
        }
    }

    #[test]
    fn unavailable_video_keeps_the_reason_without_the_extractor_prefix() {
        let stderr = "ERROR: [youtube] dQw4w9WgXcQ: Video unavailable. This video is private";
        match classify_failure(stderr) {
            YtDlpError::VideoUnavailable(reason) => {
                assert_eq!(reason, "Video unavailable. This video is private");
            }
            other => panic!("unexpected error: {other:?}"),
        }
    }

    #[test]
    fn not_found_is_unavailable_rather_than_offline() {
        let stderr = "ERROR: [youtube] abc: Unable to download webpage: HTTP Error 404: Not Found";
        assert!(matches!(
            classify_failure(stderr),
            YtDlpError::VideoUnavailable(_)
        ));
    }

    #[test]
    fn full_disk_is_detected_on_linux_and_windows() {
        let linux = "ERROR: unable to write data: [Errno 28] No space left on device";
        let windows =
            "ERROR: unable to write data: [WinError 112] There is not enough space on the disk";
        assert!(matches!(classify_failure(linux), YtDlpError::DiskFull));
        assert!(matches!(classify_failure(windows), YtDlpError::DiskFull));
    }

    #[test]
    fn empty_stderr_still_produces_a_message() {
        match classify_failure("  \n") {
            YtDlpError::Failed(message) => assert!(!message.is_empty()),
            other => panic!("unexpected error: {other:?}"),
        }
    }
}
