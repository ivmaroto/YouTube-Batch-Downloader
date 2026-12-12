//! Download engine: processes the queue in the background with a limited number of parallel
//! downloads, lets the user cancel any of them and reports every change of state to the
//! frontend through events.

mod error;
mod events;
mod job;
mod partial_files;
mod process;
mod progress;
mod quality;
mod video_id;

use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::pin::pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use tauri::{AppHandle, ExitRequestApi, Manager, State};
use tokio::sync::Notify;
use tokio_util::sync::CancellationToken;

pub use error::DownloadError;
use events::DownloadStatus;
use job::JobOutcome;
use progress::ProgressUpdate;
pub use quality::VideoQuality;
use video_id::VideoId;

/// Two parallel downloads use the connection well without YouTube throttling the app.
const MAX_PARALLEL_DOWNLOADS: usize = 2;

/// How long closing the app waits for cancelled downloads to stop and clean up.
const SHUTDOWN_TIMEOUT: Duration = Duration::from_secs(10);

/// Shared state that makes sure only one queue is processed at a time.
#[derive(Default)]
pub struct DownloadEngine {
    run: Mutex<Option<QueueRun>>,
    /// Woken when the current run ends.
    run_ended: Notify,
    is_shutting_down: AtomicBool,
}

/// The videos of the queue being processed.
struct QueueRun {
    /// Videos waiting for a free download slot, in queue order.
    pending: VecDeque<String>,
    /// Videos being downloaded, with the token that cancels each of them.
    active: HashMap<String, CancellationToken>,
}

impl DownloadEngine {
    fn run(&self) -> MutexGuard<'_, Option<QueueRun>> {
        // The lock is never held while the run is half-updated, so a poisoned one is still valid.
        self.run.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// Returns `false` if another queue is already being processed.
    fn begin(&self, video_ids: Vec<String>) -> bool {
        let mut run = self.run();
        if run.is_some() {
            return false;
        }
        *run = Some(QueueRun {
            pending: video_ids.into(),
            active: HashMap::new(),
        });
        true
    }

    /// Moves the next pending video to the active ones.
    fn next_job(&self) -> Option<(String, CancellationToken)> {
        let mut run = self.run();
        let run = run.as_mut()?;
        let video_id = run.pending.pop_front()?;
        let cancellation = CancellationToken::new();
        run.active.insert(video_id.clone(), cancellation.clone());
        Some((video_id, cancellation))
    }

    fn finish_job(&self, video_id: &str) {
        if let Some(run) = self.run().as_mut() {
            run.active.remove(video_id);
        }
    }

    fn end(&self) {
        *self.run() = None;
        self.run_ended.notify_waiters();
    }

    /// Cancels the videos `should_cancel` selects. Active downloads report their own
    /// cancellation once their process is stopped; the pending ones are returned instead.
    fn cancel(&self, should_cancel: impl Fn(&str) -> bool) -> Vec<String> {
        let mut run = self.run();
        let Some(run) = run.as_mut() else {
            return Vec::new();
        };

        run.active
            .iter()
            .filter(|(video_id, _)| should_cancel(video_id))
            .for_each(|(_, cancellation)| cancellation.cancel());

        let (cancelled, kept) = run
            .pending
            .drain(..)
            .partition(|video_id| should_cancel(video_id));
        run.pending = kept;
        cancelled.into()
    }

    async fn wait_until_idle(&self) {
        let mut run_ended = pin!(self.run_ended.notified());
        // Registers the waiter before checking, so an end in between is not missed.
        run_ended.as_mut().enable();
        if self.run().is_some() {
            run_ended.await;
        }
    }
}

/// What every download of a queue run shares.
struct RunSettings {
    destination: PathBuf,
    quality: VideoQuality,
}

/// Starts downloading `video_ids` in order and returns immediately; progress arrives as events.
///
/// Without a `destination`, videos are saved to the user's Downloads folder.
#[tauri::command]
pub fn process_queue(
    app: AppHandle,
    engine: State<'_, DownloadEngine>,
    video_ids: Vec<String>,
    quality: VideoQuality,
    destination: Option<PathBuf>,
) -> Result<(), DownloadError> {
    let destination = resolve_destination(&app, destination)?;

    let workers = video_ids.len().min(MAX_PARALLEL_DOWNLOADS);
    if !engine.begin(video_ids) {
        return Err(DownloadError::AlreadyRunning);
    }

    let settings = RunSettings {
        destination,
        quality,
    };
    tauri::async_runtime::spawn(process_all(app, settings, workers));
    Ok(())
}

/// Cancels one video of the queue being processed, whether it is downloading or pending.
#[tauri::command]
pub fn cancel_download(app: AppHandle, engine: State<'_, DownloadEngine>, video_id: String) {
    let cancelled = engine.cancel(|id| id == video_id);
    report_cancelled(&app, &cancelled);
}

/// Cancels every video of the queue being processed.
#[tauri::command]
pub fn cancel_queue(app: AppHandle, engine: State<'_, DownloadEngine>) {
    let cancelled = engine.cancel(|_| true);
    report_cancelled(&app, &cancelled);
}

/// Stops running downloads before the app exits, so no temporary files are left behind.
pub fn on_exit_requested(app: &AppHandle, api: &ExitRequestApi) {
    let engine = app.state::<DownloadEngine>();
    let has_downloads = engine.run().is_some();
    // The second request comes from `app.exit` below and must go through.
    if !has_downloads || engine.is_shutting_down.swap(true, Ordering::SeqCst) {
        return;
    }

    api.prevent_exit();
    engine.cancel(|_| true);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let engine = app.state::<DownloadEngine>();
        // A process that refuses to stop must not keep the app open forever.
        let _ = tokio::time::timeout(SHUTDOWN_TIMEOUT, engine.wait_until_idle()).await;
        app.exit(0);
    });
}

fn resolve_destination(app: &AppHandle, chosen: Option<PathBuf>) -> Result<PathBuf, DownloadError> {
    let destination = match chosen {
        Some(folder) => folder,
        None => app
            .path()
            .download_dir()
            .map_err(|error| DownloadError::DestinationUnavailable(error.to_string()))?,
    };
    // A relative path would depend on the folder the app was started from.
    if !destination.is_absolute() || !destination.is_dir() {
        return Err(DownloadError::DestinationUnavailable(format!(
            "{} does not exist.",
            destination.display()
        )));
    }
    Ok(destination)
}

fn report_cancelled(app: &AppHandle, video_ids: &[String]) {
    for video_id in video_ids {
        events::emit_status(app, video_id, DownloadStatus::Cancelled);
    }
}

async fn process_all(app: AppHandle, settings: RunSettings, workers: usize) {
    let settings = Arc::new(settings);
    let workers: Vec<_> = (0..workers)
        .map(|_| tauri::async_runtime::spawn(run_worker(app.clone(), Arc::clone(&settings))))
        .collect();

    for worker in workers {
        // A failed download has already reported its own error through an event.
        let _ = worker.await;
    }

    app.state::<DownloadEngine>().end();
    events::emit_finished(&app);
}

/// Takes videos from the queue one by one, so they start in queue order.
async fn run_worker(app: AppHandle, settings: Arc<RunSettings>) {
    let engine = app.state::<DownloadEngine>();
    while let Some((video_id, cancellation)) = engine.next_job() {
        download_one(&app, &video_id, &settings, &cancellation).await;
        engine.finish_job(&video_id);
    }
}

async fn download_one(
    app: &AppHandle,
    video_id: &str,
    settings: &RunSettings,
    cancellation: &CancellationToken,
) {
    events::emit_status(
        app,
        video_id,
        DownloadStatus::Downloading { progress: None },
    );

    let report_progress =
        |update: ProgressUpdate| events::emit_status(app, video_id, update.into());
    let result = match VideoId::parse(video_id) {
        Ok(id) => {
            let RunSettings {
                destination,
                quality,
            } = settings;
            job::download(
                app,
                &id,
                destination,
                *quality,
                cancellation,
                report_progress,
            )
            .await
        }
        Err(error) => Err(error),
    };

    let status = match result {
        Ok(JobOutcome::Completed(file_path)) => DownloadStatus::Completed {
            file_path: file_path.map(|path| path.to_string_lossy().into_owned()),
        },
        Ok(JobOutcome::Cancelled) => DownloadStatus::Cancelled,
        Err(error) => DownloadStatus::Failed { error },
    };
    events::emit_status(app, video_id, status);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn engine_with(video_ids: &[&str]) -> DownloadEngine {
        let engine = DownloadEngine::default();
        assert!(engine.begin(video_ids.iter().map(|id| (*id).to_owned()).collect()));
        engine
    }

    #[test]
    fn only_one_queue_runs_at_a_time() {
        let engine = engine_with(&["a"]);
        assert!(!engine.begin(vec!["b".to_owned()]));
        engine.end();
        assert!(engine.begin(vec!["b".to_owned()]));
    }

    #[test]
    fn jobs_start_in_queue_order() {
        let engine = engine_with(&["a", "b", "c"]);
        let started: Vec<String> =
            std::iter::from_fn(|| engine.next_job().map(|(id, _)| id)).collect();
        assert_eq!(started, ["a", "b", "c"]);
    }

    #[test]
    fn cancelling_a_pending_video_removes_it_from_the_queue() {
        let engine = engine_with(&["a", "b", "c"]);

        assert_eq!(engine.cancel(|id| id == "b"), ["b"]);

        let (first, _) = engine.next_job().unwrap();
        let (second, _) = engine.next_job().unwrap();
        assert_eq!([first, second], ["a", "c"]);
        assert!(engine.next_job().is_none());
    }

    #[test]
    fn cancelling_an_active_video_triggers_its_token() {
        let engine = engine_with(&["a", "b"]);
        let (_, first) = engine.next_job().unwrap();
        let (_, second) = engine.next_job().unwrap();

        assert!(engine.cancel(|id| id == "a").is_empty());

        assert!(first.is_cancelled());
        assert!(!second.is_cancelled());
    }

    #[test]
    fn cancelling_everything_stops_active_and_pending_videos() {
        let engine = engine_with(&["a", "b", "c"]);
        let (_, active) = engine.next_job().unwrap();

        assert_eq!(engine.cancel(|_| true), ["b", "c"]);

        assert!(active.is_cancelled());
        assert!(engine.next_job().is_none());
    }

    #[test]
    fn cancelling_without_a_run_does_nothing() {
        assert!(DownloadEngine::default().cancel(|_| true).is_empty());
    }
}
