//! Events the download engine emits so the frontend can follow the queue without polling.

use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::DownloadError;

/// Emitted every time a video changes state. Mirrored in `src/modules/download/types.ts`.
pub const STATUS_EVENT: &str = "download-status";
/// Emitted once every video of a `process_queue` call has completed or failed.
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
    Downloading,
    Completed {
        /// `None` when yt-dlp did not report where it saved the file.
        file_path: Option<String>,
    },
    Failed {
        error: DownloadError,
    },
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

    fn to_json(status: DownloadStatus) -> serde_json::Value {
        serde_json::to_value(DownloadStatusEvent {
            video_id: "dQw4w9WgXcQ".into(),
            status,
        })
        .unwrap()
    }

    #[test]
    fn downloading_event_has_a_flat_shape() {
        assert_eq!(
            to_json(DownloadStatus::Downloading),
            json!({ "videoId": "dQw4w9WgXcQ", "status": "downloading" })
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
