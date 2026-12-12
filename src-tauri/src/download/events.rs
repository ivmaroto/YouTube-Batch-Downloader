//! Events the download engine emits so the frontend can follow the queue without polling.

use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::DownloadError;
use super::progress::{DownloadProgress, ProgressUpdate};

/// Emitted every time a video changes state. Mirrored in `src/modules/download/types.ts`.
pub const STATUS_EVENT: &str = "download-status";
/// Emitted once every video of a `process_queue` call has completed, failed or been cancelled.
pub const FINISHED_EVENT: &str = "download-finished";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadStatusEvent {
    pub video_id: String,
    #[serde(flatten)]
    pub status: DownloadStatus,
}

/// Serialized with a `status` tag, so new states (such as progress) can be added without
/// changing the existing ones.
#[derive(Debug, Clone, Serialize)]
#[serde(
    tag = "status",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum DownloadStatus {
    Downloading {
        /// `None` until yt-dlp reports its first progress.
        progress: Option<DownloadProgress>,
    },
    /// ffmpeg is merging the video and audio streams.
    Processing,
    Completed {
        /// `None` when yt-dlp did not report where it saved the file.
        file_path: Option<String>,
    },
    Failed {
        error: DownloadError,
    },
    Cancelled,
}

impl From<ProgressUpdate> for DownloadStatus {
    fn from(update: ProgressUpdate) -> Self {
        match update {
            ProgressUpdate::Downloading(progress) => Self::Downloading {
                progress: Some(progress),
            },
            ProgressUpdate::Processing => Self::Processing,
        }
    }
}

pub fn emit_status(app: &AppHandle, video_id: &str, status: DownloadStatus) {
    let event = DownloadStatusEvent {
        video_id: video_id.to_owned(),
        status,
    };
    // Emitting only fails if the window is gone, in which case nobody is listening.
    let _ = app.emit(STATUS_EVENT, event);
}

pub fn emit_finished(app: &AppHandle) {
    let _ = app.emit(FINISHED_EVENT, ());
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::download::progress::Stream;

    fn to_json(status: DownloadStatus) -> serde_json::Value {
        serde_json::to_value(DownloadStatusEvent {
            video_id: "dQw4w9WgXcQ".into(),
            status,
        })
        .unwrap()
    }

    #[test]
    fn downloading_event_starts_without_progress() {
        assert_eq!(
            to_json(DownloadStatus::Downloading { progress: None }),
            json!({ "videoId": "dQw4w9WgXcQ", "status": "downloading", "progress": null })
        );
    }

    #[test]
    fn downloading_event_includes_the_progress() {
        let progress = DownloadProgress {
            stream: Stream::Audio,
            percent: Some(42.5),
            bytes_per_second: Some(1024.0),
            eta_seconds: Some(7),
        };
        assert_eq!(
            to_json(DownloadStatus::Downloading {
                progress: Some(progress)
            }),
            json!({
                "videoId": "dQw4w9WgXcQ",
                "status": "downloading",
                "progress": {
                    "stream": "audio",
                    "percent": 42.5,
                    "bytesPerSecond": 1024.0,
                    "etaSeconds": 7
                }
            })
        );
    }

    #[test]
    fn processing_and_cancelled_events_carry_no_data() {
        assert_eq!(
            to_json(DownloadStatus::Processing),
            json!({ "videoId": "dQw4w9WgXcQ", "status": "processing" })
        );
        assert_eq!(
            to_json(DownloadStatus::Cancelled),
            json!({ "videoId": "dQw4w9WgXcQ", "status": "cancelled" })
        );
    }

    #[test]
    fn completed_event_includes_the_file_path() {
        let status = DownloadStatus::Completed {
            file_path: Some("C:\\Users\\me\\Downloads\\video.mp4".into()),
        };
        assert_eq!(
            to_json(status),
            json!({
                "videoId": "dQw4w9WgXcQ",
                "status": "completed",
                "filePath": "C:\\Users\\me\\Downloads\\video.mp4"
            })
        );
    }

    #[test]
    fn failed_event_includes_a_typed_error() {
        let status = DownloadStatus::Failed {
            error: DownloadError::InvalidVideoId("x".into()),
        };
        let json = to_json(status);
        assert_eq!(json["status"], "failed");
        assert_eq!(json["error"]["kind"], "invalidVideo");
    }
}
