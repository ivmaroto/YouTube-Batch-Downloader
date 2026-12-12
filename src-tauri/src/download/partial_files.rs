//! Removes the temporary files yt-dlp leaves behind when a download is cancelled or fails, so the
//! destination folder only ever contains finished videos.

use std::fs;
use std::path::Path;

use super::VideoId;

/// Deletes every temporary file of `video_id` in `folder`. Finished files are never touched.
pub fn remove(folder: &Path, video_id: &VideoId) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let is_partial = entry
            .file_name()
            .to_str()
            .is_some_and(|name| is_partial_file(name, video_id));
        if is_partial && let Err(error) = fs::remove_file(entry.path()) {
            eprintln!("Could not remove {}: {error}", entry.path().display());
        }
    }
}

/// Matches the names produced by `OUTPUT_TEMPLATE` (`Title [id].ext`) while downloading:
/// `.part` and `.ytdl` files, fragments, single streams waiting to be merged (`.f137.mp4`) and
/// ffmpeg's `.temp.mp4` output.
fn is_partial_file(name: &str, video_id: &VideoId) -> bool {
    let Some((_, suffix)) = name.split_once(&format!("[{video_id}].")) else {
        return false;
    };
    is_single_stream(suffix)
        || suffix.ends_with(".part")
        || suffix.ends_with(".ytdl")
        || suffix.contains(".part-Frag")
        || suffix.starts_with("temp.")
        || suffix.contains(".temp.")
}

/// Streams downloaded separately are named after their format id: `.f137.mp4`, `.f251-drc.webm`.
fn is_single_stream(suffix: &str) -> bool {
    let Some(rest) = suffix.strip_prefix('f') else {
        return false;
    };
    let digits = rest.chars().take_while(char::is_ascii_digit).count();
    digits > 0 && rest[digits..].starts_with(['.', '-'])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn id() -> VideoId {
        VideoId::parse("dQw4w9WgXcQ").unwrap()
    }

    #[test]
    fn matches_temporary_files_of_the_video() {
        for name in [
            "Song [dQw4w9WgXcQ].mp4.part",
            "Song [dQw4w9WgXcQ].f137.mp4",
            "Song [dQw4w9WgXcQ].f251.webm.part",
            "Song [dQw4w9WgXcQ].f251-drc.webm",
            "Song [dQw4w9WgXcQ].f140.m4a.ytdl",
            "Song [dQw4w9WgXcQ].mp4.part-Frag12",
            "Song [dQw4w9WgXcQ].temp.mp4",
        ] {
            assert!(is_partial_file(name, &id()), "{name} should be removed");
        }
    }

    #[test]
    fn keeps_finished_files_and_other_videos() {
        for name in [
            "Song [dQw4w9WgXcQ].mp4",
            "Song [dQw4w9WgXcQ].webm",
            "Song [dQw4w9WgXcQ].f4v",
            "Other [aaaaaaaaaaa].mp4.part",
            "notes.txt",
        ] {
            assert!(!is_partial_file(name, &id()), "{name} should be kept");
        }
    }

    #[test]
    fn removes_only_temporary_files_from_the_folder() {
        let folder = std::env::temp_dir().join(format!("ytbd-partial-{}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let finished = folder.join("Song [dQw4w9WgXcQ].mp4");
        let partial = folder.join("Song [dQw4w9WgXcQ].f137.mp4.part");
        fs::write(&finished, "video").unwrap();
        fs::write(&partial, "half a video").unwrap();

        remove(&folder, &id());

        assert!(finished.exists());
        assert!(!partial.exists());
        fs::remove_dir_all(&folder).unwrap();
    }
}
