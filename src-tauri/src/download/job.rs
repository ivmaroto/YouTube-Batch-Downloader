//! Downloads a single video by running the yt-dlp sidecar.

use std::path::{Path, PathBuf};

use tauri::AppHandle;
use tauri_plugin_shell::process::CommandEvent;

use super::{DownloadError, VideoId};
use crate::yt_dlp::{self, YtDlpError};

/// Prefix of the line yt-dlp prints once the final file is in place.
const FILE_PATH_MARKER: &str = "[ytbd:file] ";

/// Keeps titles short enough for Windows paths, which are limited to 260 characters by default.
const OUTPUT_TEMPLATE: &str = "%(title).150B [%(id)s].%(ext)s";

/// Best quality up to 1080p, preferring MP4/M4A streams so the merged file plays everywhere.
/// Becomes configurable in the settings phase.
const FORMAT_SORT: &str = "res:1080,ext:mp4:m4a";

/// Downloads `video_id` into `destination` and returns the path of the saved file, if reported.
pub async fn download(
    app: &AppHandle,
    video_id: &VideoId,
    destination: &Path,
) -> Result<Option<PathBuf>, DownloadError> {
    let args = download_args(video_id, destination, &sidecar_dir()?);
    let (mut events, _child) = yt_dlp::command(app)?
        .args(args)
        .spawn()
        .map_err(|error| YtDlpError::Unavailable(error.to_string()))?;

    let mut file_path = None;
    let mut stderr = String::new();
    let mut succeeded = false;

    while let Some(event) = events.recv().await {
        match event {
            CommandEvent::Stdout(line) => {
                file_path = file_path.or_else(|| parse_file_path(&String::from_utf8_lossy(&line)));
            }
            CommandEvent::Stderr(line) => {
                stderr.push_str(&String::from_utf8_lossy(&line));
                stderr.push('\n');
            }
            CommandEvent::Terminated(payload) => succeeded = payload.code == Some(0),
            _ => {}
        }
    }

    if succeeded {
        Ok(file_path)
    } else {
        Err(yt_dlp::classify_failure(&stderr).into())
    }
}

fn download_args(video_id: &VideoId, destination: &Path, ffmpeg_dir: &Path) -> Vec<String> {
    let print_file_path = format!("after_move:{FILE_PATH_MARKER}%(filepath)s");
    [
        "--format-sort",
        FORMAT_SORT,
        "--merge-output-format",
        "mp4",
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
        "--",
        &video_id.watch_url(),
    ]
    .map(str::to_owned)
    .to_vec()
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
    fn uses_the_bundled_ffmpeg_and_merges_to_mp4() {
        let args = sample_args();
        assert_eq!(value_after(&args, "--ffmpeg-location"), "/opt/app");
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
