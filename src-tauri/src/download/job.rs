//! Downloads a single video by running the yt-dlp sidecar.

use std::path::{Path, PathBuf};

use tauri::AppHandle;
use tauri_plugin_shell::process::CommandEvent;
use tokio_util::sync::CancellationToken;

use super::progress::{self, ProgressUpdate};
use super::quality::VideoQuality;
use super::{DownloadError, VideoId, partial_files, process};
use crate::yt_dlp::{self, YtDlpError};

/// Prefix of the line yt-dlp prints once the final file is in place.
const FILE_PATH_MARKER: &str = "[ytbd:file] ";

/// Keeps titles short enough for Windows paths, which are limited to 260 characters by default.
const OUTPUT_TEMPLATE: &str = "%(title).150B [%(id)s].%(ext)s";

pub enum JobOutcome {
    /// Holds the path of the saved file, if yt-dlp reported it.
    Completed(Option<PathBuf>),
    Cancelled,
}

/// Downloads `video_id` into `destination` at `quality`, reporting progress through `on_progress`.
///
/// When the download does not complete, its temporary files are removed before returning.
pub async fn download(
    app: &AppHandle,
    video_id: &VideoId,
    destination: &Path,
    quality: VideoQuality,
    cancellation: &CancellationToken,
    on_progress: impl FnMut(ProgressUpdate),
) -> Result<JobOutcome, DownloadError> {
    let result = run_yt_dlp(
        app,
        video_id,
        destination,
        quality,
        cancellation,
        on_progress,
    )
    .await;
    if !matches!(result, Ok(JobOutcome::Completed(_))) {
        partial_files::remove(destination, video_id);
    }
    result
}

async fn run_yt_dlp(
    app: &AppHandle,
    video_id: &VideoId,
    destination: &Path,
    quality: VideoQuality,
    cancellation: &CancellationToken,
    mut on_progress: impl FnMut(ProgressUpdate),
) -> Result<JobOutcome, DownloadError> {
    let args = download_args(video_id, destination, quality, &sidecar_dir()?);
    let (mut events, child) = yt_dlp::command(app)?
        .args(args)
        .spawn()
        .map_err(|error| YtDlpError::Unavailable(error.to_string()))?;
    let mut child = Some(child);

    let mut file_path = None;
    let mut stderr = String::new();
    let mut succeeded = false;
    let mut cancelled = false;

    loop {
        tokio::select! {
            event = events.recv() => match event {
                Some(CommandEvent::Stdout(line)) => {
                    let line = String::from_utf8_lossy(&line);
                    if let Some(update) = progress::parse_line(&line) {
                        on_progress(update);
                    }
                    file_path = file_path.or_else(|| parse_file_path(&line));
                }
                Some(CommandEvent::Stderr(line)) => {
                    let line = String::from_utf8_lossy(&line);
                    match progress::parse_line(&line) {
                        Some(update) => on_progress(update),
                        None => {
                            stderr.push_str(&line);
                            stderr.push('\n');
                        }
                    }
                }
                Some(CommandEvent::Terminated(payload)) => succeeded = payload.code == Some(0),
                Some(_) => {}
                // The process has exited and its output is fully read.
                None => break,
            },
            // Keep reading until the process is gone, so its files are released before cleanup.
            () = cancellation.cancelled(), if child.is_some() => {
                if let Some(child) = child.take() {
                    process::kill_tree(child);
                    cancelled = true;
                }
            }
        }
    }

    if cancelled {
        Ok(JobOutcome::Cancelled)
    } else if succeeded {
        Ok(JobOutcome::Completed(file_path))
    } else {
        Err(yt_dlp::classify_failure(&stderr).into())
    }
}

fn download_args(
    video_id: &VideoId,
    destination: &Path,
    quality: VideoQuality,
    ffmpeg_dir: &Path,
) -> Vec<String> {
    let print_file_path = format!("after_move:{FILE_PATH_MARKER}%(filepath)s");
    let options = [
        "--ffmpeg-location",
        &ffmpeg_dir.to_string_lossy(),
        "--paths",
        &destination.to_string_lossy(),
        "--output",
        OUTPUT_TEMPLATE,
        // Use the download time as the file date, so new files appear first in the folder.
        "--no-mtime",
        "--print",
        &print_file_path,
    ]
    .map(str::to_owned);

    quality
        .yt_dlp_args()
        .into_iter()
        .chain(options)
        .chain(progress::yt_dlp_args())
        .chain(["--".to_owned(), video_id.watch_url()])
        .collect()
}

/// The ffmpeg sidecar is installed next to the app executable, like every Tauri sidecar.
fn sidecar_dir() -> Result<PathBuf, YtDlpError> {
    std::env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
        .ok_or_else(|| YtDlpError::Unavailable("the app folder could not be located".to_owned()))
}

fn parse_file_path(line: &str) -> Option<PathBuf> {
    line.trim_end()
        .strip_prefix(FILE_PATH_MARKER)
        .filter(|path| !path.is_empty())
        .map(PathBuf::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_args() -> Vec<String> {
        download_args(
            &VideoId::parse("dQw4w9WgXcQ").unwrap(),
            Path::new("/home/me/Downloads"),
            VideoQuality::Max720p,
            Path::new("/opt/app"),
        )
    }

    fn value_after(args: &[String], flag: &str) -> String {
        let index = args.iter().position(|arg| arg == flag).unwrap();
        args[index + 1].clone()
    }

    #[test]
    fn url_comes_last_after_the_end_of_options() {
        let args = sample_args();
        assert_eq!(
            args[args.len() - 2..],
            ["--", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"]
        );
    }

    #[test]
    fn saves_into_the_destination_folder() {
        assert_eq!(value_after(&sample_args(), "--paths"), "/home/me/Downloads");
    }

    #[test]
    fn uses_the_bundled_ffmpeg() {
        assert_eq!(value_after(&sample_args(), "--ffmpeg-location"), "/opt/app");
    }

    #[test]
    fn applies_the_chosen_quality() {
        let args = sample_args();
        assert_eq!(value_after(&args, "--format-sort"), "res:720,ext:mp4:m4a");
        assert_eq!(value_after(&args, "--merge-output-format"), "mp4");
    }

    #[test]
    fn prints_the_final_file_path_with_the_marker() {
        let template = value_after(&sample_args(), "--print");
        assert_eq!(template, "after_move:[ytbd:file] %(filepath)s");
    }

    #[test]
    fn parses_the_file_path_line() {
        assert_eq!(
            parse_file_path("[ytbd:file] C:\\Users\\me\\Downloads\\Song [dQw4w9WgXcQ].mp4\r\n"),
            Some(PathBuf::from(
                "C:\\Users\\me\\Downloads\\Song [dQw4w9WgXcQ].mp4"
            ))
        );
    }

    #[test]
    fn ignores_other_output_lines() {
        assert_eq!(parse_file_path("[download] 42.0% of 10MiB"), None);
        assert_eq!(parse_file_path("[ytbd:file] "), None);
    }
}
