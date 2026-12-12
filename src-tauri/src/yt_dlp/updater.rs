//! Keeps yt-dlp current without reinstalling the app.
//!
//! YouTube changes often break yt-dlp, and its fixes ship within days. The bundled sidecar lives
//! next to the app executable, which is not writable without administrator rights (MSI installs)
//! and would be restored by an installer repair anyway. So, on every start, the bundled binary is
//! copied into the app's local data folder and updated there with yt-dlp's own updater, which
//! verifies the published checksums. Until that finishes, or if it fails (for example offline),
//! the bundled sidecar keeps being used.

use std::cmp::Ordering;
use std::path::{Path, PathBuf};
use std::sync::{PoisonError, RwLock};

use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

use super::{BASE_ARGS, sidecar_dir};

/// File name of yt-dlp once installed, without the target triple of the sidecar.
const BINARY_NAME: &str = if cfg!(windows) {
    "yt-dlp.exe"
} else {
    "yt-dlp"
};

/// Path of the updatable copy of yt-dlp, set once it is ready to be used.
#[derive(Default)]
pub struct ManagedYtDlp(RwLock<Option<PathBuf>>);

impl ManagedYtDlp {
    pub fn path(&self) -> Option<PathBuf> {
        self.0
            .read()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    fn set(&self, path: PathBuf) {
        *self.0.write().unwrap_or_else(PoisonError::into_inner) = Some(path);
    }
}

#[derive(Debug, thiserror::Error)]
enum UpdateError {
    #[error("the {0} folder could not be located")]
    MissingFolder(&'static str),
    #[error("yt-dlp at {0} does not run")]
    NotRunnable(PathBuf),
    #[error("yt-dlp could not be copied: {0}")]
    Copy(#[from] std::io::Error),
}

/// Updates yt-dlp in the background. Failures are only logged: the bundled sidecar still works.
pub fn spawn_update(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        match update(&app).await {
            Ok(path) => app.state::<ManagedYtDlp>().set(path),
            Err(error) => eprintln!("yt-dlp was not updated, using the bundled one: {error}"),
        }
    });
}

async fn update(app: &AppHandle) -> Result<PathBuf, UpdateError> {
    let bundled = sidecar_dir()
        .ok_or(UpdateError::MissingFolder("app"))?
        .join(BINARY_NAME);
    let managed = app
        .path()
        .app_local_data_dir()
        .map_err(|_| UpdateError::MissingFolder("app data"))?
        .join("bin")
        .join(BINARY_NAME);

    let bundled_version = version_of(app, &bundled)
        .await
        .ok_or_else(|| UpdateError::NotRunnable(bundled.clone()))?;
    let managed_version = version_of(app, &managed).await;
    // A new app version may bundle a yt-dlp newer than the copy, which also replaces a broken copy.
    if managed_version.is_none_or(|version| is_older(&version, &bundled_version)) {
        install_copy(bundled.clone(), managed.clone()).await?;
    }

    self_update(app, &managed).await;
    if version_of(app, &managed).await.is_some() {
        return Ok(managed);
    }
    // The update left an unusable binary: go back to the bundled version.
    install_copy(bundled, managed.clone()).await?;
    version_of(app, &managed)
        .await
        .map(|_| managed.clone())
        .ok_or(UpdateError::NotRunnable(managed))
}

/// Runs `yt-dlp --version`. `None` if the binary is missing or does not run.
async fn version_of(app: &AppHandle, binary: &Path) -> Option<String> {
    if !binary.is_file() {
        return None;
    }
    let output = app
        .shell()
        .command(binary)
        .args(BASE_ARGS)
        .arg("--version")
        .output()
        .await
        .ok()?;
    let version = String::from_utf8_lossy(&output.stdout).trim().to_owned();
    (output.status.success() && !version.is_empty()).then_some(version)
}

/// Runs yt-dlp's own updater, which does nothing when it is already on the latest release.
async fn self_update(app: &AppHandle, binary: &Path) {
    let result = app
        .shell()
        .command(binary)
        .args(BASE_ARGS)
        .arg("--update")
        .output()
        .await;
    if let Ok(output) = result {
        // A failed check (for example, offline) only explains why on stderr.
        let summary = if output.status.success() {
            output.stdout
        } else {
            output.stderr
        };
        eprintln!(
            "yt-dlp update check: {}",
            String::from_utf8_lossy(&summary).trim()
        );
    }
}

/// Copies through a temporary file, so a copy interrupted halfway never replaces a working one.
async fn install_copy(from: PathBuf, to: PathBuf) -> Result<(), UpdateError> {
    tauri::async_runtime::spawn_blocking(move || {
        let folder = to.parent().expect("the managed path is inside a folder");
        std::fs::create_dir_all(folder)?;
        let partial = to.with_extension("partial");
        std::fs::copy(&from, &partial)?;
        std::fs::rename(&partial, &to)
    })
    .await
    .map_err(|error| std::io::Error::other(error.to_string()))?
    .map_err(UpdateError::from)
}

/// Compares yt-dlp versions such as `2026.12.06` or `2026.12.06.1` number by number.
fn is_older(version: &str, than: &str) -> bool {
    let numbers = |version: &str| -> Vec<u64> {
        version
            .split('.')
            .map(|part| part.parse().unwrap_or(0))
            .collect()
    };
    numbers(version).cmp(&numbers(than)) == Ordering::Less
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_release_dates() {
        assert!(is_older("2026.11.30", "2026.12.06"));
        assert!(!is_older("2026.12.06", "2026.12.06"));
        assert!(!is_older("2027.01.02", "2026.12.06"));
    }

    #[test]
    fn a_patch_release_is_newer_than_its_date() {
        assert!(is_older("2026.12.06", "2026.12.06.1"));
        assert!(!is_older("2026.12.06.1", "2026.12.06"));
    }

    #[test]
    fn compares_numbers_rather_than_text() {
        assert!(is_older("2026.9.30", "2026.10.01"));
    }
}
