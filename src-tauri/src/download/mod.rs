//! Download engine: processes the queue in the background with a limited number of parallel
//! downloads and reports every change of state to the frontend through events.

mod error;
mod events;
mod job;
mod video_id;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager, State};
use tokio::sync::Semaphore;

pub use error::DownloadError;
use events::DownloadStatus;
use video_id::VideoId;

/// Two parallel downloads use the connection well without YouTube throttling the app.
const MAX_PARALLEL_DOWNLOADS: usize = 2;

/// Shared state that makes sure only one queue is processed at a time.
#[derive(Default)]
pub struct DownloadEngine {
    is_processing: AtomicBool,
}

/// Starts downloading `video_ids` in order and returns immediately; progress arrives as events.
#[tauri::command]
pub fn process_queue(
    app: AppHandle,
    engine: State<'_, DownloadEngine>,
    video_ids: Vec<String>,
) -> Result<(), DownloadError> {
    let destination = app
        .path()
        .download_dir()
        .map_err(|error| DownloadError::DestinationUnavailable(error.to_string()))?;

    if engine.is_processing.swap(true, Ordering::SeqCst) {
        return Err(DownloadError::AlreadyRunning);
    }

    tauri::async_runtime::spawn(process_all(app, video_ids, destination));
    Ok(())
}

async fn process_all(app: AppHandle, video_ids: Vec<String>, destination: PathBuf) {
    let destination = Arc::new(destination);
    let slots = Arc::new(Semaphore::new(MAX_PARALLEL_DOWNLOADS));
    let mut downloads = Vec::with_capacity(video_ids.len());

    // Waiting for a free slot before spawning keeps the downloads in queue order.
    for video_id in video_ids {
        let Ok(slot) = Arc::clone(&slots).acquire_owned().await else {
            break;
        };
        let (app, destination) = (app.clone(), Arc::clone(&destination));
        downloads.push(tauri::async_runtime::spawn(async move {
            download_one(&app, &video_id, &destination).await;
            drop(slot);
        }));
    }

    for download in downloads {
        // A failed task has already reported its own error through an event.
        let _ = download.await;
    }

    app.state::<DownloadEngine>()
        .is_processing
        .store(false, Ordering::SeqCst);
    events::emit_finished(&app);
}

async fn download_one(app: &AppHandle, video_id: &str, destination: &Path) {
    events::emit_status(app, video_id, DownloadStatus::Downloading);

    let result = match VideoId::parse(video_id) {
        Ok(id) => job::download(app, &id, destination).await,
        Err(error) => Err(error),
    };

    let status = match result {
        Ok(file_path) => DownloadStatus::Completed {
            file_path: file_path.map(|path| path.to_string_lossy().into_owned()),
        },
        Err(error) => DownloadStatus::Failed { error },
    };
    events::emit_status(app, video_id, status);
}
